"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  EllipsisVerticalIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Settings2Icon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { useLocale } from "@/internalization/locale-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useDateFns } from "@/hooks/use-date-fns";
import { cn } from "@/lib/utils";
import { LinearLoading } from "@/components/linear-loading";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { useDirection } from "@/components/ui/direction";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import type { CatalogModifierGroup } from "../schemas/catalog-modifier-schema";
import {
  CATALOG_MODIFIER_GROUPS_PATH,
  archiveModifierGroup,
  getArchiveModifierGroupErrorStatus,
  getModifierGroups,
  getModifierGroupsErrorStatus,
  getUpdateModifierGroupErrorStatus,
  updateModifierGroup,
} from "../services/catalog-modifier-service";
import type {
  ArchiveModifierGroupErrorStatus,
  UpdateModifierGroupErrorStatus,
} from "../services/catalog-modifier-service";
import { ModifierGroupDialog } from "./ModifierGroupDialog";
import { ModifierGroupManager } from "./ModifierGroupManager";
import { ColumnsManager } from "./ColumnsManager";

type ModifierGroupsListProps = {
  dictionary: MenuDictionary["modifierGroups"];
} & React.ComponentProps<"div">;

type StatusFilterValue = "all" | "active" | "archived";

const STATUS_FILTER_VALUES: StatusFilterValue[] = ["all", "active", "archived"];

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (actions stays). */
const COLUMN_MANAGER_IDS = ["name", "rules", "status", "createdAt"] as const;

/** Total table columns: name, rules, status, createdAt, actions. */
const MODIFIER_GROUP_COLUMN_COUNT = 5;

/**
 * The selection-rule summary, e.g. "حداقل ۱ · حداکثر ۳" or
 * "بدون حداقل · بدون محدودیت". Counts are localized through the locale tag.
 */
function getRulesLabel(
  group: CatalogModifierGroup,
  rules: MenuDictionary["modifierGroups"]["list"]["rules"],
  localeTag: string,
): string {
  const formatCount = (count: number) => count.toLocaleString(localeTag);
  const minPart =
    group.minSelects > 0
      ? rules.min.replace("{count}", formatCount(group.minSelects))
      : rules.noMin;
  const maxPart =
    group.maxSelects === null
      ? rules.noMax
      : rules.max.replace("{count}", formatCount(group.maxSelects));

  return `${minPart} · ${maxPart}`;
}

function ModifierGroupRow({
  group,
  dictionary,
  localeTag,
  hiddenColumns,
  canUpdate,
  canDelete,
  onEdit,
  onManage,
  onArchive,
  onRestore,
}: {
  group: CatalogModifierGroup;
  dictionary: MenuDictionary["modifierGroups"];
  localeTag: string;
  hiddenColumns: string[];
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (group: CatalogModifierGroup) => void;
  onManage: (group: CatalogModifierGroup) => void;
  onArchive: (group: CatalogModifierGroup) => void;
  onRestore: (group: CatalogModifierGroup) => void;
}) {
  const list = dictionary.list;
  const dateFns = useDateFns();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  return (
    <TableRow className="group/row divide-x">
      {!hiddenColumns.includes("name") ? (
        <TableCell>
          <span
            className={cn(
              "truncate font-medium",
              !group.isActive && "text-muted-foreground",
            )}
          >
            {group.name}
          </span>
        </TableCell>
      ) : null}
      {!hiddenColumns.includes("rules") ? (
        <TableCell>
          <span className="whitespace-nowrap text-muted-foreground">
            {getRulesLabel(group, list.rules, localeTag)}
          </span>
        </TableCell>
      ) : null}
      {!hiddenColumns.includes("status") ? (
        <TableCell>
          <Badge variant={group.isActive ? "secondary" : "outline"}>
            {list.status[group.isActive ? "active" : "archived"]}
          </Badge>
        </TableCell>
      ) : null}
      {!hiddenColumns.includes("createdAt") ? (
        <TableCell>
          <span className="whitespace-nowrap text-muted-foreground tabular-nums">
            {dateFns.format(dateFns.parseISO(group.createdAt), "d MMMM yyyy", {
              locale: dateFns.locale,
            })}
          </span>
        </TableCell>
      ) : null}
      <TableCell className="text-center">
        {canUpdate || canDelete ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={list.rowMenu.label}
                />
              }
            >
              <EllipsisVerticalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align={menuAlign} className="w-40">
              {canUpdate ? (
                <DropdownMenuItem
                  className="min-h-9"
                  onClick={() => onEdit(group)}
                >
                  <PencilIcon />
                  {list.rowMenu.edit}
                </DropdownMenuItem>
              ) : null}
              {canUpdate ? (
                <DropdownMenuItem
                  className="min-h-9"
                  onClick={() => onManage(group)}
                >
                  <Settings2Icon />
                  {list.rowMenu.manage}
                </DropdownMenuItem>
              ) : null}
              {group.isActive && canDelete ? (
                <DropdownMenuItem
                  className="min-h-9"
                  variant="destructive"
                  onClick={() => onArchive(group)}
                >
                  <ArchiveIcon />
                  {list.rowMenu.archive}
                </DropdownMenuItem>
              ) : null}
              {!group.isActive && canUpdate ? (
                <DropdownMenuItem
                  className="min-h-9"
                  onClick={() => onRestore(group)}
                >
                  <ArchiveRestoreIcon />
                  {list.rowMenu.restore}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </TableCell>
    </TableRow>
  );
}

function ModifierGroupsList({
  dictionary,
  className,
  ...props
}: ModifierGroupsListProps) {
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const { tag: localeTag } = useLocale();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [statusFilter, setStatusFilter] = React.useState<StatusFilterValue>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [hiddenColumns, setHiddenColumns] = React.useState<string[]>([]);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editGroup, setEditGroup] = React.useState<CatalogModifierGroup | null>(
    null,
  );
  const [manageGroup, setManageGroup] =
    React.useState<CatalogModifierGroup | null>(null);
  const [archiveTarget, setArchiveTarget] =
    React.useState<CatalogModifierGroup | null>(null);

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchGroups,
  } = useQuery({
    queryKey: [CATALOG_MODIFIER_GROUPS_PATH],
    queryFn: getModifierGroups,
  });

  const groups = data?.modifierGroups ?? null;

  const canCreate = canWorkspace("catalog:modifier:create");
  const canUpdate = canWorkspace("catalog:modifier:update");
  const canDelete = canWorkspace("catalog:modifier:delete");

  const firstErrorStatus = isError ? getModifierGroupsErrorStatus(error) : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = statusFilter !== "all" || search !== "";

  const visibleGroups = React.useMemo(() => {
    if (groups === null) return [];

    return groups.filter((group) => {
      if (
        statusFilter !== "all" &&
        group.isActive !== (statusFilter === "active")
      ) {
        return false;
      }

      if (!search) return true;

      return group.name.toLowerCase().includes(search);
    });
  }, [groups, statusFilter, search]);

  const restoreMutation = useMutation({
    mutationFn: (groupId: string) =>
      updateModifierGroup(groupId, { isActive: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CATALOG_MODIFIER_GROUPS_PATH] });
      toast.success(dictionary.toasts.restored);
    },
    onError: (restoreError) => {
      const status: UpdateModifierGroupErrorStatus | null =
        getUpdateModifierGroupErrorStatus(restoreError);

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (groupId: string) => archiveModifierGroup(groupId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CATALOG_MODIFIER_GROUPS_PATH] });
      toast.success(dictionary.toasts.archived);
      setArchiveTarget(null);
    },
    onError: (archiveError) => {
      const status: ArchiveModifierGroupErrorStatus | null =
        getArchiveModifierGroupErrorStatus(archiveError);

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const statusFilterOptions = React.useMemo(
    () =>
      STATUS_FILTER_VALUES.map((value) => ({
        value,
        label:
          value === "all" ? list.statusFilter.all : list.status[value],
      })),
    [list],
  );

  const statusFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(statusFilterOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [statusFilterOptions],
  );

  const columnCount = MODIFIER_GROUP_COLUMN_COUNT - hiddenColumns.length;

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}
      {...props}
    >
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
        {groups !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {groups.length}
          </Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full gap-2 lg:w-auto">
          <Combobox
            items={statusFilterItems}
            value={statusFilter}
            onValueChange={(value) =>
              setStatusFilter((value ?? "all") as StatusFilterValue)
            }
          >
            <ComboboxInput
              className="min-w-0 flex-1 lg:w-40 lg:flex-none"
              disabled={isLoading}
              placeholder={list.statusFilter.label}
              aria-label={list.statusFilter.label}
              showClear
            />
            <ComboboxContent>
              <ComboboxList>
                {statusFilterOptions.map((option) => (
                  <ComboboxItem key={option.value} value={option.value}>
                    {option.label}
                  </ComboboxItem>
                ))}
              </ComboboxList>
              <ComboboxEmpty>{list.search.notFound}</ComboboxEmpty>
            </ComboboxContent>
          </Combobox>
        </div>
        {canCreate ? (
          <Button
            size="sm"
            className="w-full lg:ms-auto lg:w-auto"
            onClick={() => setIsCreateOpen(true)}
          >
            <PlusIcon />
            {dictionary.create}
          </Button>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <InputGroup className="w-full sm:w-64">
            <InputGroupInput
              type="search"
              disabled={isLoading}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={list.search.label}
              aria-label={list.search.label}
            />
            <InputGroupAddon align="inline-start">
              <IoIosSearch className="size-5" />
            </InputGroupAddon>
          </InputGroup>
          <div className="ms-auto flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={list.reload}
                    disabled={isFetching}
                    onClick={() => refetchGroups()}
                  />
                }
              >
                <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
              </TooltipTrigger>
              <TooltipContent>{list.reload}</TooltipContent>
            </Tooltip>
            <ColumnsManager
              label={list.columnsManager.label}
              menuAlign={menuAlign}
              columns={COLUMN_MANAGER_IDS.map((id) => ({
                id,
                label: list.columns[id],
                isVisible: !hiddenColumns.includes(id),
                onToggle: (visible) =>
                  setHiddenColumns((columns) =>
                    visible
                      ? columns.filter((columnId) => columnId !== id)
                      : columns.includes(id)
                        ? columns
                        : [...columns, id],
                  ),
              }))}
            />
          </div>
        </div>
        {isLoading ? <LinearLoading label={dictionary.loading} /> : null}
        <Table>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              {!hiddenColumns.includes("name") ? (
                <TableHead className="bg-table-header text-start">
                  {list.columns.name}
                </TableHead>
              ) : null}
              {!hiddenColumns.includes("rules") ? (
                <TableHead className="bg-table-header text-start">
                  {list.columns.rules}
                </TableHead>
              ) : null}
              {!hiddenColumns.includes("status") ? (
                <TableHead className="bg-table-header text-start">
                  {list.columns.status}
                </TableHead>
              ) : null}
              {!hiddenColumns.includes("createdAt") ? (
                <TableHead className="bg-table-header text-start">
                  {list.columns.createdAt}
                </TableHead>
              ) : null}
              <TableHead className="w-24 bg-table-header text-center">
                {list.columns.actions}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
                <TableRow key={`loading-${index}`} className="divide-x">
                  <TableCell colSpan={columnCount}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {firstErrorStatus === 401 || firstErrorStatus === 403
                      ? dictionary.toasts.errors.forbidden
                      : dictionary.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : visibleGroups.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              visibleGroups.map((group) => (
                <ModifierGroupRow
                  key={group.id}
                  group={group}
                  dictionary={dictionary}
                  localeTag={localeTag}
                  hiddenColumns={hiddenColumns}
                  canUpdate={canUpdate}
                  canDelete={canDelete}
                  onEdit={setEditGroup}
                  onManage={setManageGroup}
                  onArchive={setArchiveTarget}
                  onRestore={(target) => restoreMutation.mutate(target.id)}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <ModifierGroupDialog
        open={isCreateOpen || editGroup !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditGroup(null);
          }
        }}
        group={editGroup}
        dictionary={dictionary}
      />
      {manageGroup !== null ? (
        <ModifierGroupManager
          open={manageGroup !== null}
          onOpenChange={(open) => {
            if (!open) setManageGroup(null);
          }}
          group={manageGroup}
          groups={groups ?? []}
          dictionary={dictionary}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
        />
      ) : null}
      <AlertDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <ArchiveIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>{dictionary.archiveDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {dictionary.archiveDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archiveMutation.isPending}>
              {dictionary.archiveDialog.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={archiveMutation.isPending}
              onClick={() =>
                archiveTarget && archiveMutation.mutate(archiveTarget.id)
              }
            >
              {archiveMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <ArchiveIcon />
              )}
              {dictionary.archiveDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export type { ModifierGroupsListProps };
export { ModifierGroupsList };
