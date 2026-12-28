"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { ConversionForm } from "./ConversionForm";
import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";

type ConversionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dictionary: InventoryDictionary["conversions"];
};

/**
 * Create dialog. Conversions are declare-once rows — there is no edit;
 * the list's row menu covers delete (and a re-declare). Closes after a
 * successful submit unless the form's "close after save" toggle is off
 * (batch entry).
 */
function ConversionDialog({
  open,
  onOpenChange,
  dictionary,
}: ConversionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>{dictionary.form.createTitle}</DialogTitle>
        </DialogHeader>
        <ConversionForm
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { ConversionDialogProps };
export { ConversionDialog };
