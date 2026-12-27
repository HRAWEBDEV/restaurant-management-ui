"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import type { Reservation } from "../schemas/reservation-schema";
import type { Dictionary as ReservationsDictionary } from "@/internalization/dictionaries/reservations/dictionary";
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
 * submit.
 */
function ReservationDialog({
  open,
  onOpenChange,
  reservation,
  tables,
  dictionary,
}: ReservationDialogProps) {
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
        />
      </DialogContent>
    </Dialog>
  );
}

export type { ReservationDialogProps };
export { ReservationDialog };
