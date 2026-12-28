"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  rowSelectionFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { ReactTable, Row, RowSelectionState } from "@tanstack/react-table";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  EllipsisVerticalIcon,
  HistoryIcon,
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
import { ActivityDialog } from "@/components/activity-dialog";
import { LinearLoading } from "@/components/linear-loading";
import { formatTemplate } from "@/lib/format-template";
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
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";

type ModifierGroupsListProps = {
  dictionary: MenuDictionary["modifierGroups"];
} & React.ComponentProps<"div">;

type StatusFilterValue = "all" | "active" | "archived";

const STATUS_FILTER_VALUES: StatusFilterValue[] = ["all", "active", "archived"];

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (actions stays). */
const COLUMN_MANAGER_IDS = ["name", "rules", "status", "createdAt"] as const;

/** Fixed widths for the actions column, which is not resizable. */
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["actions", "status"]);

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type ModifierGroupsTableMeta = {
  list: MenuDictionary["modifierGroups"]["list"];
  localeTag: string;
  canUpdate: boolean;
  canDelete: boolean;
  canViewActivity: boolean;
  onEdit: (group: CatalogModifierGroup) => void;
  onManage: (group: CatalogModifierGroup) => void;
  onArchive: (group: CatalogModifierGroup) => void;
  onRestore: (group: CatalogModifierGroup) => void;
  onHistory: (group: CatalogModifierGroup) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as ModifierGroupsTableMeta,
});
const helper = createColumnHelper<typeof features, CatalogModifierGroup>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * Actions keeps a fixed width, is not pinnable and is always pinned to the
 * end region. Cells resolve per-render state (dictionary, permissions,
 * callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "name",
    size: 220,
    minSize: 120,
    cell: ({ row }) => <GroupNameCell group={row.original} />,
  }),
  helper.display({
    id: "rules",
    size: 160,
    minSize: 112,
    cell: ({ row, table }) => (
      <GroupRulesCell
        group={row.original}
        rules={table.options.meta!.list.rules}
        localeTag={table.options.meta!.localeTag}
      />
    ),
  }),
  helper.display({
    id: "status",
    size: 112,
    minSize: 88,
    cell: ({ row, table }) => (
      <GroupStatusCell
        group={row.original}
        list={table.options.meta!.list}
      />
    ),
  }),
  helper.display({
    id: "createdAt",
    size: 160,
    minSize: 120,
    cell: ({ row }) => <GroupCreatedAtCell group={row.original} />,
  }),
  helper.display({
    id: "actions",
    enableResizing: false,
    // Always pinned to the end region; no pin control is offered.
    enablePinning: false,
    size: ACTIONS_COLUMN_WIDTH,
    cell: ({ row, table }) => {
      const meta = table.options.meta!;

      return (
        <GroupActionsCell
          group={row.original}
          list={meta.list}
          canUpdate={meta.canUpdate}
          canDelete={meta.canDelete}
          canViewActivity={meta.canViewActivity}
          onEdit={meta.onEdit}
          onManage={meta.onManage}
          onArchive={meta.onArchive}
          onRestore={meta.onRestore}
          onHistory={meta.onHistory}
        />
      );
    },
  }),
]);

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

function GroupNameCell({ group }: { group: CatalogModifierGroup }) {
  return (
    <span
      className={cn(
        "truncate font-medium",
        !group.isActive && "text-muted-foreground",
      )}
    >
      {group.name}
    </span>
  );
}

function GroupRulesCell({
  group,
  rules,
  localeTag,
}: {
  group: CatalogModifierGroup;
  rules: MenuDictionary["modifierGroups"]["list"]["rules"];
  localeTag: string;
}) {
  return (
    <span className="whitespace-nowrap text-muted-foreground">
      {getRulesLabel(group, rules, localeTag)}
    </span>
  );
}

function GroupStatusCell({
  group,
  list,
}: {
  group: CatalogModifierGroup;
  list: MenuDictionary["modifierGroups"]["list"];
}) {
  return (
    <Badge variant={group.isActive ? "secondary" : "outline"}>
      {list.status[group.isActive ? "active" : "archived"]}
    </Badge>
  );
}

function GroupCreatedAtCell({ group }: { group: CatalogModifierGroup }) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(group.createdAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function GroupActionsCell({
  group,
  list,
  canUpdate,
  canDelete,
  canViewActivity,
  onEdit,
  onManage,
  onArchive,
  onRestore,
  onHistory,
}: {
  group: CatalogModifierGroup;
  list: MenuDictionary["modifierGroups"]["list"];
  canUpdate: boolean;
  canDelete: boolean;
  canViewActivity: boolean;
  onEdit: (group: CatalogModifierGroup) => void;
  onManage: (group: CatalogModifierGroup) => void;
  onArchive: (group: CatalogModifierGroup) => void;
  onRestore: (group: CatalogModifierGroup) => void;
  onHistory: (group: CatalogModifierGroup) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  if (!canUpdate && !canDelete && !canViewActivity) return null;

  return (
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
        {canViewActivity ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onHistory(group)}>
            <HistoryIcon />
            {list.rowMenu.history}
          </DropdownMenuItem>
        ) : null}
        {canUpdate ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onEdit(group)}>
            <PencilIcon />
            {list.rowMenu.edit}
          </DropdownMenuItem>
        ) : null}
        {canUpdate ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onManage(group)}>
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
  );
}

/**
 * Generic row renderer through the TanStack cell model, with sticky pinned
 * cells.
 */
function ModifierGroupRow({
  row,
  table,
}: {
  row: Row<typeof features, CatalogModifierGroup>;
  table: ReactTable<typeof features, CatalogModifierGroup>;
}) {
  const isSelected = row.getIsSelected();

  return (
    <TableRow
      className={cn(
        "divide-x",
        // Overrides the primitive's neutral `data-[state=selected]:bg-muted`
        // with the themed selection tint (same `data-state` variant, so
        // `cn`'s tailwind-merge keeps the later one).
        isSelected && "data-[state=selected]:bg-table-row-selected",
      )}
      data-state={isSelected ? "selected" : undefined}
      aria-selected={isSelected}
      onClick={(event) => row.getToggleSelectedHandler()(event)}
    >
      {row.getVisibleCells().map((cell) => {
        const pinned = cell.column.getIsPinned();

        return (
          <TableCell
            key={cell.id}
            className={cn(
              // Solid, row-inherited background so the sticky pinned cells
              // mask content scrolling beneath.
              "bg-inherit",
              CENTERED_COLUMN_IDS.has(cell.column.id) && "text-center",
              // The actions button fills the cell height; no cell padding.
              cell.column.id === "actions" && "p-0",
              pinned && "sticky",
            )}
            onClick={
              cell.column.id === "actions"
                ? (event) => event.stopPropagation()
                : undefined
            }
            style={
              pinned === "start"
                ? { insetInlineStart: cell.column.getStart("start") }
                : pinned === "end"
                  ? { insetInlineEnd: cell.column.getAfter("end") }
                  : undefined
            }
          >
            <table.FlexRender cell={cell} />
          </TableCell>
        );
      })}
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
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editGroup, setEditGroup] = React.useState<CatalogModifierGroup | null>(
    null,
  );
  const [manageGroup, setManageGroup] =
    React.useState<CatalogModifierGroup | null>(null);
  const [archiveTarget, setArchiveTarget] =
    React.useState<CatalogModifierGroup | null>(null);
  const [historyTarget, setHistoryTarget] =
    React.useState<CatalogModifierGroup | null>(null);
  // TanStack row selection, keyed by the stable row (group) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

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
  const canViewActivity = canWorkspace("activity:read");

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

  const headerLabels: Record<string, string> = {
    ...list.columns,
  };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleGroups,
    // Stable identity, not the default index, so React keys rows by the
    // group id and any row-model churn keeps row components stable.
    getRowId: (row) => row.id,
    // Click-to-select rows, owned as controlled state so selections survive
    // refetches (rows keyed by the stable `getRowId`).
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    // `onChange` commits widths while dragging for a live preview; the
    // direction inverts the drag delta at the source for RTL layouts.
    columnResizeMode: "onChange",
    columnResizeDirection: direction,
    // The actions column is always pinned to the end region.
    initialState: {
      columnPinning: { start: [], end: ["actions"] },
    },
    meta: {
      list,
      localeTag,
      canUpdate,
      canDelete,
      canViewActivity,
      onEdit: setEditGroup,
      onManage: setManageGroup,
      onArchive: setArchiveTarget,
      onRestore: (target) => restoreMutation.mutate(target.id),
      onHistory: setHistoryTarget,
    },
  });

  const columnCount = table.getVisibleLeafColumns().length;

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
              className="min-w-0 flex-1 lg:w-56 lg:flex-none"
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
          <div className="me-auto flex items-center gap-1">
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
                label: headerLabels[id],
                isVisible: table.getColumn(id)?.getIsVisible() ?? false,
                onToggle: (visible) =>
                  table.getColumn(id)?.toggleVisibility(visible),
              }))}
            />
          </div>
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
        </div>
        {/* Also shown for background refetches (reload button, invalidations),
            where `isLoading` alone stays false once data is cached. */}
        {isLoading || isFetching ? (
          <LinearLoading label={dictionary.loading} />
        ) : null}
        <Table
          className="table-fixed"
          style={{ width: `max(100%, ${table.getTotalSize()}px)` }}
        >
          <colgroup>
            {table.getHeaderGroups()[0]?.headers.map((header) => (
              <col key={header.id} style={{ width: header.column.getSize() }} />
            ))}
          </colgroup>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="divide-x">
                {headerGroup.headers.map((header) => {
                  const column = header.column;
                  const pinned = column.getIsPinned();

                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        "bg-table-header",
                        CENTERED_COLUMN_IDS.has(column.id)
                          ? "text-center"
                          : "text-start",
                        // Pinned heads stick horizontally inside the sticky
                        // thead; center heads only anchor the resize handle.
                        pinned ? "sticky z-10" : "relative",
                      )}
                      style={
                        pinned === "start"
                          ? { insetInlineStart: column.getStart("start") }
                          : pinned === "end"
                            ? { insetInlineEnd: column.getAfter("end") }
                            : undefined
                      }
                    >
                      <div
                        className={cn(
                          "flex min-w-0 items-center gap-1",
                          // Centered heads center their label; the pin menu
                          // anchors to the inline end independently (below).
                          column.getCanPin() && !CENTERED_COLUMN_IDS.has(column.id)
                            ? "justify-between"
                            : "justify-center",
                        )}
                      >
                        <span>{headerLabels[column.id]}</span>
                        {column.getCanPin() ? (
                          <div
                            className={cn(
                              CENTERED_COLUMN_IDS.has(column.id) &&
                                // Clears the inline-end resize handle strip.
                                "absolute inset-y-0 end-0 flex items-center pe-2.5",
                            )}
                          >
                            <ColumnPinMenu
                              label={formatTemplate(list.pinColumn, {
                                column: headerLabels[column.id],
                              })}
                              menuAlign={menuAlign}
                              isPinned={column.getIsPinned()}
                              onPin={(position) => column.pin(position)}
                              pinToStartLabel={list.pinToStart}
                              pinToEndLabel={list.pinToEnd}
                              unpinLabel={list.unpin}
                            />
                          </div>
                        ) : null}
                      </div>
                      {column.getCanResize() ? (
                        <ColumnResizeHandle
                          label={formatTemplate(list.resizeColumn, {
                            column: headerLabels[column.id],
                          })}
                          direction={direction}
                          width={column.getSize()}
                          minWidth={column.columnDef.minSize ?? 0}
                          isResizing={column.getIsResizing()}
                          onStartResize={header.getResizeHandler()}
                          onResizeByStep={(step) =>
                            table.setColumnSizing((sizing) => ({
                              ...sizing,
                              [column.id]: Math.max(
                                column.columnDef.minSize ?? 0,
                                (sizing[column.id] ??
                                  column.columnDef.size ??
                                  0) + step,
                              ),
                            }))
                          }
                          onReset={() => column.resetSize()}
                        />
                      ) : null}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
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
              table.getRowModel().rows.map((row) => (
                <ModifierGroupRow key={row.id} row={row} table={table} />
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
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="modifier_group"
          entityId={historyTarget.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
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
