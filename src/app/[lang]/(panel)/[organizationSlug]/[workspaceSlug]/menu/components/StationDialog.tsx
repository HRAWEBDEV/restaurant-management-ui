"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { CatalogStation } from "../schemas/catalog-station-schema";
import { StationForm } from "./StationForm";
import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";

type StationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The station to edit, or `null` to create a new one. */
  station: CatalogStation | null;
  dictionary: MenuDictionary["stations"];
};

/**
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
 */
function StationDialog({
  open,
  onOpenChange,
  station,
  dictionary,
}: StationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {station ? dictionary.form.editTitle : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <StationForm
          station={station}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { StationDialogProps };
export { StationDialog };
