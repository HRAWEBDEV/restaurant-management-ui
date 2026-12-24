"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import {
  EllipsisVerticalIcon,
  Loader2Icon,
  UnlinkIcon,
} from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { useLocale } from "@/internalization/locale-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { CatalogModifierGroup } from "../schemas/catalog-modifier-schema";
import { CATALOG_MODIFIER_GROUPS_PATH, getModifierGroups } from "../services/catalog-modifier-service";
import {
  attachModifierGroup,
  detachModifierGroup,
  getAttachModifierGroupErrorStatus,
  getItemModifierGroups,
  getItemModifierGroupsErrorStatus,
  getItemModifierGroupsPath,
  getDetachModifierGroupErrorStatus,
} from "../services/catalog-item-service";
import type {
  AttachModifierGroupErrorStatus,
  DetachModifierGroupErrorStatus,
} from "../services/catalog-item-service";

type ItemModifierGroupsPanelProps = {
  itemId: string;
  dictionary: MenuDictionary["items"];
};

const LOADING_ROW_COUNT = 3;

/**
 * The modifier-groups tab of the item editor: the groups attached to the
 * item, with an attach combobox (candidates come from the workspace's
 * active, not-yet-attached groups) and a detach row action. Detaching never
 * deletes the group.
 */
function ItemModifierGroupsPanel({
  itemId,
  dictionary,
}: ItemModifierGroupsPanelProps) {
  const editor = dictionary.editor;
  const groups = editor.modifierGroups;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const { tag: localeTag } = useLocale();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  const queryKey = React.useMemo(
    () => [getItemModifierGroupsPath(itemId)],
    [itemId],
  );
  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => getItemModifierGroups(itemId),
  });

  const groupsQuery = useQuery({
    queryKey: [CATALOG_MODIFIER_GROUPS_PATH],
    queryFn: getModifierGroups,
  });

  const [detachTarget, setDetachTarget] =
    React.useState<CatalogModifierGroup | null>(null);

  const attachments = data?.attachments ?? null;

  const attachedIds = React.useMemo(
    () => new Set((attachments ?? []).map((entry) => entry.group.id)),
    [attachments],
  );

  const candidates = React.useMemo(
    () =>
      (groupsQuery.data?.modifierGroups ?? []).filter(
        (candidate) =>
          candidate.isActive && !attachedIds.has(candidate.id),
      ),
    [groupsQuery.data, attachedIds],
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

  const canAttach = canWorkspace("catalog:modifier:create");
  const canDetach = canWorkspace("catalog:modifier:delete");

  const attachMutation = useMutation({
    mutationFn: (modifierGroupId: string) =>
      attachModifierGroup(itemId, { modifierGroupId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(groups.toasts.attached);
    },
    onError: (attachError) => {
      const status: AttachModifierGroupErrorStatus | null =
        getAttachModifierGroupErrorStatus(attachError);

      if (status === 409) {
        toast.error(groups.toasts.errors.attachConflict);

        return;
      }

      if (status === 404) {
        toast.error(groups.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(groups.toasts.errors.forbidden);

        return;
      }

      toast.error(groups.toasts.errors.generic);
    },
  });

  const detachMutation = useMutation({
    mutationFn: (groupId: string) => detachModifierGroup(itemId, groupId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(groups.toasts.detached);
      setDetachTarget(null);
    },
    onError: (detachError) => {
      const status: DetachModifierGroupErrorStatus | null =
        getDetachModifierGroupErrorStatus(detachError);

      if (status === 404) {
        toast.error(groups.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(groups.toasts.errors.forbidden);

        return;
      }

      toast.error(groups.toasts.errors.generic);
    },
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        {attachments !== null ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {groups.count.replace("{count}", String(attachments.length))}
          </span>
        ) : null}
        {canAttach ? (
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
                placeholder={groups.attachPlaceholder}
                aria-label={groups.attach}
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
                <ComboboxEmpty>{groups.attachAllSelected}</ComboboxEmpty>
              </ComboboxContent>
            </Combobox>
          </div>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        {isLoading ? <LinearLoading label={editor.loading} /> : null}
        <Table>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              <TableHead className="bg-table-header text-start">
                {groups.columns.name}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {groups.columns.rules}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {groups.columns.status}
              </TableHead>
              <TableHead className="w-24 bg-table-header text-center">
                {groups.columns.actions}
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
                  <span className="text-sm text-muted-foreground">
                    {getItemModifierGroupsErrorStatus(error) === 401 ||
                    getItemModifierGroupsErrorStatus(error) === 403
                      ? groups.toasts.errors.forbidden
                      : groups.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : (attachments ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {groups.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              (attachments ?? []).map((entry) => (
                <TableRow key={entry.attachment.id} className="divide-x">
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
                  <TableCell>
                    <span className="whitespace-nowrap text-muted-foreground">
                      {entry.group.minSelects > 0
                        ? groups.rules.min.replace(
                            "{count}",
                            entry.group.minSelects.toLocaleString(localeTag),
                          )
                        : groups.rules.noMin}
                      {" · "}
                      {entry.group.maxSelects === null
                        ? groups.rules.noMax
                        : groups.rules.max.replace(
                            "{count}",
                            entry.group.maxSelects.toLocaleString(localeTag),
                          )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={entry.group.isActive ? "secondary" : "outline"}>
                      {groups.status[entry.group.isActive ? "active" : "archived"]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    {canDetach ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={groups.rowMenu.label}
                            />
                          }
                        >
                          <EllipsisVerticalIcon />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align={menuAlign} className="w-40">
                          <DropdownMenuItem
                            className="min-h-9"
                            variant="destructive"
                            onClick={() => setDetachTarget(entry.group)}
                          >
                            <UnlinkIcon />
                            {groups.rowMenu.detach}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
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
            <AlertDialogTitle>{groups.detachDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {groups.detachDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={detachMutation.isPending}>
              {groups.detachDialog.cancel}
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
              {groups.detachDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export type { ItemModifierGroupsPanelProps };
export { ItemModifierGroupsPanel };
