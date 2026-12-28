"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EllipsisVerticalIcon,
  HistoryIcon,
  Loader2Icon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useDateFns } from "@/hooks/use-date-fns";
import { ActivityDialog } from "@/components/activity-dialog";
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
import { Button } from "@/components/ui/button";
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

import type { AvailabilityWindow } from "../schemas/catalog-item-schema";
import {
  deleteAvailabilityWindow,
  getDeleteAvailabilityWindowErrorStatus,
  getAvailabilityWindows,
  getAvailabilityWindowsErrorStatus,
  getItemAvailabilityPath,
} from "../services/catalog-item-service";
import type { DeleteAvailabilityWindowErrorStatus } from "../services/catalog-item-service";
import { AvailabilityWindowDialog } from "./AvailabilityWindowDialog";

type ItemAvailabilityPanelProps = {
  itemId: string;
  dictionary: MenuDictionary["items"];
};

const LOADING_ROW_COUNT = 3;

/** "09:00" → 540, direction-agnostic for comparisons. */
function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);

  return hours * 60 + minutes;
}

/** The window's day list, "یکشنبه، دوشنبه" style, in the engine's order. */
function getDaysLabel(
  window: AvailabilityWindow,
  weekdays: MenuDictionary["items"]["editor"]["availability"]["weekdays"],
): string {
  return window.daysOfWeek
    .map((day) => weekdays[String(day) as keyof typeof weekdays])
    .join("، ");
}

/**
 * The availability tab of the item editor. Windows are immutable in the
 * engine (no update endpoint) — the panel offers create and delete only.
 */
function ItemAvailabilityPanel({
  itemId,
  dictionary,
}: ItemAvailabilityPanelProps) {
  const editor = dictionary.editor;
  const availability = editor.availability;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const dateFns = useDateFns();

  const queryKey = React.useMemo(
    () => [getItemAvailabilityPath(itemId)],
    [itemId],
  );
  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => getAvailabilityWindows(itemId),
  });

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] =
    React.useState<AvailabilityWindow | null>(null);
  const [historyTarget, setHistoryTarget] =
    React.useState<AvailabilityWindow | null>(null);

  const windows = data?.windows ?? null;

  const canCreate = canWorkspace("catalog:availability:create");
  const canDelete = canWorkspace("catalog:availability:delete");
  const canViewActivity = canWorkspace("activity:read");
  // Windows are immutable (no update route), so the row menu's history
  // item is the only window-level entry — creation and deletion are the
  // whole lifecycle.
  const canOpenRowMenu = canDelete || canViewActivity;

  const deleteMutation = useMutation({
    mutationFn: (windowId: string) =>
      deleteAvailabilityWindow(itemId, windowId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(availability.toasts.deleted);
      setDeleteTarget(null);
    },
    onError: (deleteError) => {
      const status: DeleteAvailabilityWindowErrorStatus | null =
        getDeleteAvailabilityWindowErrorStatus(deleteError);

      if (status === 404) {
        toast.error(availability.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(availability.toasts.errors.forbidden);

        return;
      }

      toast.error(availability.toasts.errors.generic);
    },
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        {windows !== null ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {availability.count.replace("{count}", String(windows.length))}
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
            {availability.add}
          </Button>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        {isLoading ? <LinearLoading label={editor.loading} /> : null}
        <Table>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              <TableHead className="bg-table-header text-start">
                {availability.columns.days}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {availability.columns.time}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {availability.columns.season}
              </TableHead>
              <TableHead className="w-24 bg-table-header text-center">
                {availability.columns.actions}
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
                    {getAvailabilityWindowsErrorStatus(error) === 401 ||
                    getAvailabilityWindowsErrorStatus(error) === 403
                      ? availability.toasts.errors.forbidden
                      : availability.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : (windows ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {availability.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              (windows ?? []).map((window) => {
                const isOvernight =
                  timeToMinutes(window.endTime) <
                  timeToMinutes(window.startTime);

                return (
                  <TableRow key={window.id} className="divide-x">
                    <TableCell>
                      <span className="whitespace-nowrap text-muted-foreground">
                        {getDaysLabel(window, availability.weekdays)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="whitespace-nowrap tabular-nums">
                        {window.startTime} – {window.endTime}
                        {isOvernight ? (
                          <span className="ms-1 text-xs text-muted-foreground">
                            ({availability.overnight})
                          </span>
                        ) : null}
                      </span>
                    </TableCell>
                    <TableCell>
                      {window.effectiveFrom === null &&
                      window.effectiveUntil === null ? (
                        <span className="text-muted-foreground">
                          {availability.season.none}
                        </span>
                      ) : (
                        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                          {window.effectiveFrom
                            ? dateFns.format(
                                dateFns.parseISO(`${window.effectiveFrom}T00:00:00`),
                                "d MMM yyyy",
                                { locale: dateFns.locale },
                              )
                            : "…"}
                          {" – "}
                          {window.effectiveUntil
                            ? dateFns.format(
                                dateFns.parseISO(
                                  `${window.effectiveUntil}T00:00:00`,
                                ),
                                "d MMM yyyy",
                                { locale: dateFns.locale },
                              )
                            : "…"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {canOpenRowMenu ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={availability.rowMenu.label}
                              />
                            }
                          >
                            <EllipsisVerticalIcon />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align={menuAlign}
                            className="w-40"
                          >
                            {canViewActivity ? (
                              <DropdownMenuItem
                                className="min-h-9"
                                onClick={() => setHistoryTarget(window)}
                              >
                                <HistoryIcon />
                                {availability.rowMenu.history}
                              </DropdownMenuItem>
                            ) : null}
                            {canDelete ? (
                              <DropdownMenuItem
                                className="min-h-9"
                                variant="destructive"
                                onClick={() => setDeleteTarget(window)}
                              >
                                <Trash2Icon />
                                {availability.rowMenu.delete}
                              </DropdownMenuItem>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      <AvailabilityWindowDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        itemId={itemId}
        dictionary={dictionary}
      />
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="availability_window"
          entityId={historyTarget.id}
          entityLabel={dictionary.availabilityWindowHistory.entityLabel}
          fieldLabels={dictionary.availabilityWindowHistory.fields}
        />
      ) : null}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>
              {availability.deleteDialog.title}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {availability.deleteDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              {availability.deleteDialog.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() =>
                deleteTarget && deleteMutation.mutate(deleteTarget.id)
              }
            >
              {deleteMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <Trash2Icon />
              )}
              {availability.deleteDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export type { ItemAvailabilityPanelProps };
export { ItemAvailabilityPanel };
