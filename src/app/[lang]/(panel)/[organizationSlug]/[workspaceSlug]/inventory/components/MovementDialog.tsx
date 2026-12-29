"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import type { MovementMode } from "../schemas/inventory-movement-schema";
import { MovementForm } from "./MovementForm";

type MovementDialogProps = {
  mode: MovementMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dictionary: InventoryDictionary["wasteAdjustments"];
};

/**
 * Create dialog for one direct movement. The form is keyed by the mode so
 * switching between waste and adjustment from the panel cards always opens
 * a fresh, empty form.
 */
function MovementDialog({
  mode,
  open,
  onOpenChange,
  dictionary,
}: MovementDialogProps) {
  const modeDictionary = mode === "waste" ? dictionary.waste : dictionary.adjustment;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>{modeDictionary.dialogTitle}</DialogTitle>
        </DialogHeader>
        <MovementForm
          key={mode}
          mode={mode}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { MovementDialogProps };
export { MovementDialog };
