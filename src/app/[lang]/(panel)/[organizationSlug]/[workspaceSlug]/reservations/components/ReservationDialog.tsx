"use client";

import { useState } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";

import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import type { Reservation } from "../schemas/reservation-schema";
import type { Dictionary as ReservationsDictionary } from "@/internalization/dictionaries/reservations/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { ReservationForm } from "./ReservationForm";

type ReservationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The reservation to edit, or `null` to create a new one. */
  reservation: Reservation | null;
  /** The workspace's active tables, offered for pre-assignment. */
  tables: FloorTable[];
  dictionary: ReservationsDictionary;
};

/**
 * Create/edit dialog. Hosts the form and closes itself after a successful
 * submit. In edit mode a history button stacks the reservation's activity
 * dialog on top of the form — the create mode has no id yet, so there is
 * no history.
 */
function ReservationDialog({
  open,
  onOpenChange,
  reservation,
  tables,
  dictionary,
}: ReservationDialogProps) {
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const canViewActivity = reservation !== null && canWorkspace("activity:read");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {reservation
              ? dictionary.form.editTitle
              : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <ReservationForm
          reservation={reservation}
          tables={tables}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
          footerLeading={
            canViewActivity ? (
              <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
            ) : undefined
          }
        />
      </DialogContent>
      {reservation ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="reservation"
          entityId={reservation.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { ReservationDialogProps };
export { ReservationDialog };
