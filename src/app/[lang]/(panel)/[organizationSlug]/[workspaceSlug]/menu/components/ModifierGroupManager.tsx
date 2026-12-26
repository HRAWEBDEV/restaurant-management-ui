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
  UnlinkIcon,
} from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { useLocale } from "@/internalization/locale-context";
import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { cn } from "@/lib/utils";
import { formatMinorUnitsDeltaNumber } from "@/lib/format-money";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type {
  CatalogModifier,
  CatalogModifierGroup,
} from "../schemas/catalog-modifier-schema";
import {
  archiveModifier,
  attachChildModifierGroup,
  detachChildModifierGroup,
  getArchiveModifierErrorStatus,
  getAttachChildModifierGroupErrorStatus,
  getChildModifierGroups,
  getChildModifierGroupsErrorStatus,
  getDetachChildModifierGroupErrorStatus,
  getGroupChildrenPath,
  getGroupModifiers,
  getGroupModifiersErrorStatus,
  getGroupModifiersPath,
  getUpdateModifierErrorStatus,
  updateModifier,
} from "../services/catalog-modifier-service";
import type {
  ArchiveModifierErrorStatus,
  AttachChildModifierGroupErrorStatus,
  DetachChildModifierGroupErrorStatus,
  UpdateModifierErrorStatus,
} from "../services/catalog-modifier-service";
import { ModifierDialog } from "./ModifierDialog";

type ModifierGroupManagerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The group being managed. */
  group: CatalogModifierGroup;
  /** Every workspace group — attach candidates are filtered from it. */
  groups: CatalogModifierGroup[];
  dictionary: MenuDictionary["modifierGroups"];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
};

const LOADING_ROW_COUNT = 3;

/**
 * Shared row-menu shell (vertical ellipsis trigger, direction-aware).
 */
function ManagerRowMenu({
  dictionary,
  align,
  children,
}: {
  dictionary: MenuDictionary["modifierGroups"]["manager"];
  align: "start" | "end";
  children: React.ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={dictionary.rowMenu.label}
          />
        }
      >
        <EllipsisVerticalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-40">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function StatusBadge({
  isActive,
  labels,
}: {
  isActive: boolean;
  labels: MenuDictionary["modifierGroups"]["list"]["status"];
}) {
  return (
    <Badge variant={isActive ? "secondary" : "outline"}>
      {labels[isActive ? "active" : "archived"]}
    </Badge>
  );
}

function PanelListError({
  error,
  getStatus,
  dictionary,
}: {
  error: unknown;
  getStatus: (error: unknown) => number | null;
  dictionary: MenuDictionary["modifierGroups"];
}) {
  const status = getStatus(error);

  return (
    <span className="text-sm text-muted-foreground">
      {status === 401 || status === 403
        ? dictionary.manager.toasts.errors.forbidden
        : dictionary.manager.toasts.errors.generic}
    </span>
  );
}

function ModifiersPanel({
  group,
  dictionary,
  canCreate,
  canUpdate,
  canDelete,
}: {
  group: CatalogModifierGroup;
  dictionary: MenuDictionary["modifierGroups"];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const manager = dictionary.manager;
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const { tag: localeTag } = useLocale();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const { activeWorkspace } = useActiveWorkspace();
  const currency = activeWorkspace?.currency ?? "";
  const minorUnits = activeWorkspace?.minorUnits ?? 2;

  const queryKey = [getGroupModifiersPath(group.id)];
  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => getGroupModifiers(group.id),
  });

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editModifier, setEditModifier] = React.useState<CatalogModifier | null>(
    null,
  );
  const [archiveTarget, setArchiveTarget] = React.useState<CatalogModifier | null>(
    null,
  );

  const modifiers = data?.modifiers ?? null;

  const archiveMutation = useMutation({
    mutationFn: (modifierId: string) => archiveModifier(group.id, modifierId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(manager.toasts.archived);
      setArchiveTarget(null);
    },
    onError: (archiveError) => {
      const status: ArchiveModifierErrorStatus | null =
        getArchiveModifierErrorStatus(archiveError);

      if (status === 404) {
        toast.error(manager.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(manager.toasts.errors.forbidden);

        return;
      }

      toast.error(manager.toasts.errors.generic);
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (modifierId: string) =>
      updateModifier(group.id, modifierId, { isActive: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(manager.toasts.restored);
    },
    onError: (restoreError) => {
      const status: UpdateModifierErrorStatus | null =
        getUpdateModifierErrorStatus(restoreError);

      if (status === 404) {
        toast.error(manager.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(manager.toasts.errors.forbidden);

        return;
      }

      toast.error(manager.toasts.errors.generic);
    },
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        {modifiers !== null ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {manager.modifiersCount.replace("{count}", String(modifiers.length))}
          </span>
        ) : null}
        {canCreate ? (
          <Button
            size="sm"
            variant="outline"
            className="ms-auto"
            onClick={() => setIsCreateOpen(true)}
          >
            <PlusIcon />
            {manager.addModifier}
          </Button>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        {isLoading ? <LinearLoading label={dictionary.loading} /> : null}
        <Table>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              <TableHead className="bg-table-header text-start">
                {manager.columns.name}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {currency
                  ? `${manager.columns.priceDelta} (${currency})`
                  : manager.columns.priceDelta}
              </TableHead>
              <TableHead className="bg-table-header text-center">
                {manager.columns.status}
              </TableHead>
              <TableHead className="w-24 bg-table-header text-center">
                {manager.columns.actions}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
                <TableRow key={`loading-${index}`} className="divide-x">
                  <TableCell colSpan={4}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  <PanelListError
                    error={error}
                    getStatus={getGroupModifiersErrorStatus}
                    dictionary={dictionary}
                  />
                </TableCell>
              </TableRow>
            ) : (modifiers ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {manager.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              (modifiers ?? []).map((modifier) => (
                <TableRow key={modifier.id} className="divide-x">
                  <TableCell>
                    <span
                      className={cn(
                        "truncate font-medium",
                        !modifier.isActive && "text-muted-foreground",
                      )}
                    >
                      {modifier.name}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="whitespace-nowrap tabular-nums">
                      {formatMinorUnitsDeltaNumber(
                        modifier.priceDelta,
                        minorUnits,
                        localeTag,
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <StatusBadge
                      isActive={modifier.isActive}
                      labels={list.status}
                    />
                  </TableCell>
                  <TableCell className="text-center">
                    {canUpdate || canDelete ? (
                      <ManagerRowMenu dictionary={manager} align={menuAlign}>
                        {canUpdate ? (
                          <DropdownMenuItem
                            className="min-h-9"
                            onClick={() => setEditModifier(modifier)}
                          >
                            <PencilIcon />
                            {manager.rowMenu.edit}
                          </DropdownMenuItem>
                        ) : null}
                        {modifier.isActive && canDelete ? (
                          <DropdownMenuItem
                            className="min-h-9"
                            variant="destructive"
                            onClick={() => setArchiveTarget(modifier)}
                          >
                            <ArchiveIcon />
                            {manager.rowMenu.archive}
                          </DropdownMenuItem>
                        ) : null}
                        {!modifier.isActive && canUpdate ? (
                          <DropdownMenuItem
                            className="min-h-9"
                            onClick={() => restoreMutation.mutate(modifier.id)}
                          >
                            <ArchiveRestoreIcon />
                            {manager.rowMenu.restore}
                          </DropdownMenuItem>
                        ) : null}
                      </ManagerRowMenu>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <ModifierDialog
        open={isCreateOpen || editModifier !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditModifier(null);
          }
        }}
        group={group}
        modifier={editModifier}
        currency={currency}
        minorUnits={minorUnits}
        dictionary={dictionary}
      />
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
            <AlertDialogTitle>
              {dictionary.modifierArchiveDialog.title}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dictionary.modifierArchiveDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archiveMutation.isPending}>
              {dictionary.modifierArchiveDialog.cancel}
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
              {dictionary.modifierArchiveDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ChildrenPanel({
  group,
  groups,
  dictionary,
  canCreate,
  canDelete,
}: {
  group: CatalogModifierGroup;
  groups: CatalogModifierGroup[];
  dictionary: MenuDictionary["modifierGroups"];
  canCreate: boolean;
  canDelete: boolean;
}) {
  const manager = dictionary.manager;
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  const queryKey = [getGroupChildrenPath(group.id)];
  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => getChildModifierGroups(group.id),
  });

  const [detachTarget, setDetachTarget] =
    React.useState<CatalogModifierGroup | null>(null);

  const children = data?.children ?? null;
  const attachedIds = React.useMemo(
    () => new Set((children ?? []).map((entry) => entry.group.id)),
    [children],
  );

  const candidates = React.useMemo(
    () =>
      groups.filter(
        (candidate) =>
          candidate.id !== group.id &&
          candidate.isActive &&
          !attachedIds.has(candidate.id),
      ),
    [groups, group.id, attachedIds],
  );

  const candidateItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(
        candidates.map((candidate) => ({
          value: candidate.id,
          label: candidate.name,
        })),
        {
          getValue: (option) => option.value,
          getLabel: (option) => option.label,
        },
      ),
    [candidates],
  );

  const attachMutation = useMutation({
    mutationFn: (childGroupId: string) =>
      attachChildModifierGroup(group.id, { childGroupId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(manager.toasts.attached);
    },
    onError: (attachError) => {
      const status: AttachChildModifierGroupErrorStatus | null =
        getAttachChildModifierGroupErrorStatus(attachError);

      if (status === 409) {
        toast.error(manager.toasts.errors.attachConflict);

        return;
      }

      if (status === 404) {
        toast.error(manager.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(manager.toasts.errors.forbidden);

        return;
      }

      toast.error(manager.toasts.errors.generic);
    },
  });

  const detachMutation = useMutation({
    mutationFn: (childGroupId: string) =>
      detachChildModifierGroup(group.id, childGroupId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(manager.toasts.detached);
      setDetachTarget(null);
    },
    onError: (detachError) => {
      const status: DetachChildModifierGroupErrorStatus | null =
        getDetachChildModifierGroupErrorStatus(detachError);

      if (status === 404) {
        toast.error(manager.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(manager.toasts.errors.forbidden);

        return;
      }

      toast.error(manager.toasts.errors.generic);
    },
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        {children !== null ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {manager.childrenCount.replace("{count}", String(children.length))}
          </span>
        ) : null}
        {canCreate ? (
          <div className="ms-auto w-56">
            <Combobox
              items={candidateItems}
              value={null}
              onValueChange={(value) => {
                if (value) attachMutation.mutate(value as string);
              }}
            >
              <ComboboxInput
                className="w-full"
                placeholder={manager.attachPlaceholder}
                aria-label={manager.attach}
                showClear
                disabled={attachMutation.isPending}
              />
              <ComboboxContent>
                <ComboboxList>
                  {candidates.map((candidate) => (
                    <ComboboxItem key={candidate.id} value={candidate.id}>
                      {candidate.name}
                    </ComboboxItem>
                  ))}
                </ComboboxList>
                <ComboboxEmpty>{manager.attachAllSelected}</ComboboxEmpty>
              </ComboboxContent>
            </Combobox>
          </div>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        {isLoading ? <LinearLoading label={dictionary.loading} /> : null}
        <Table>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              <TableHead className="bg-table-header text-start">
                {manager.columns.name}
              </TableHead>
              <TableHead className="bg-table-header text-center">
                {manager.columns.status}
              </TableHead>
              <TableHead className="w-24 bg-table-header text-center">
                {manager.columns.actions}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
                <TableRow key={`loading-${index}`} className="divide-x">
                  <TableCell colSpan={3}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={3} className="h-24 text-center">
                  <PanelListError
                    error={error}
                    getStatus={getChildModifierGroupsErrorStatus}
                    dictionary={dictionary}
                  />
                </TableCell>
              </TableRow>
            ) : (children ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {manager.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              (children ?? []).map((entry) => (
                <TableRow key={entry.nesting.id} className="divide-x">
                  <TableCell>
                    <span
                      className={cn(
                        "truncate font-medium",
                        !entry.group.isActive && "text-muted-foreground",
                      )}
                    >
                      {entry.group.name}
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <StatusBadge
                      isActive={entry.group.isActive}
                      labels={list.status}
                    />
                  </TableCell>
                  <TableCell className="text-center">
                    {canDelete ? (
                      <ManagerRowMenu dictionary={manager} align={menuAlign}>
                        <DropdownMenuItem
                          className="min-h-9"
                          variant="destructive"
                          onClick={() => setDetachTarget(entry.group)}
                        >
                          <UnlinkIcon />
                          {manager.rowMenu.detach}
                        </DropdownMenuItem>
                      </ManagerRowMenu>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <AlertDialog
        open={detachTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetachTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <UnlinkIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>{manager.detachDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {manager.detachDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={detachMutation.isPending}>
              {manager.detachDialog.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={detachMutation.isPending}
              onClick={() =>
                detachTarget && detachMutation.mutate(detachTarget.id)
              }
            >
              {detachMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <UnlinkIcon />
              )}
              {manager.detachDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ModifierGroupManager({
  open,
  onOpenChange,
  group,
  groups,
  dictionary,
  canCreate,
  canUpdate,
  canDelete,
}: ModifierGroupManagerProps) {
  const manager = dictionary.manager;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* `sm:max-w` is overridden explicitly: the DialogContent base class
          sets `sm:max-w-md`, which tailwind-merge cannot dedupe against a
          `w-*` override. */}
      <DialogContent className="flex min-h-[min(32rem,80dvh)] max-h-[min(90dvh,44rem)] w-[min(56rem,100%)] sm:max-w-[min(56rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>{group.name}</DialogTitle>
          <DialogDescription className="sr-only">
            {manager.subtitle}
          </DialogDescription>
        </DialogHeader>
        <Tabs
          defaultValue="modifiers"
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          {/* Centered triggers inside a scrollable wrapper, matching the
              item editor (auto margins collapse to 0 while overflowing, so
              the scrolled-out start edge stays reachable). */}
          <div className="w-full overflow-x-auto pt-3">
            <TabsList className="mx-auto flex w-max">
              <TabsTrigger className="w-36 flex-none" value="modifiers">
                {manager.tabs.modifiers}
              </TabsTrigger>
              <TabsTrigger className="w-36 flex-none" value="children">
                {manager.tabs.children}
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent
            value="modifiers"
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
          >
            <ModifiersPanel
              group={group}
              dictionary={dictionary}
              canCreate={canCreate}
              canUpdate={canUpdate}
              canDelete={canDelete}
            />
          </TabsContent>
          <TabsContent
            value="children"
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
          >
            <ChildrenPanel
              group={group}
              groups={groups}
              dictionary={dictionary}
              canCreate={canCreate}
              canDelete={canDelete}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export type { ModifierGroupManagerProps };
export { ModifierGroupManager };
