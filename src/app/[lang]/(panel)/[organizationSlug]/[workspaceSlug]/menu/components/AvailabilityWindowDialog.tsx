"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";

import { AvailabilityWindowForm } from "./AvailabilityWindowForm";

type AvailabilityWindowDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The item whose windows are being edited. */
  itemId: string;
  dictionary: MenuDictionary["items"];
};

/**
 * Create-only availability window dialog (windows are immutable in the
 * engine). Hosts the form and closes itself after a successful submit.
 */
function AvailabilityWindowDialog({
  open,
  onOpenChange,
  itemId,
  dictionary,
}: AvailabilityWindowDialogProps) {
  const formDictionary = dictionary.editor.availabilityForm;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,44rem)] w-[min(34rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>{formDictionary.createTitle}</DialogTitle>
        </DialogHeader>
        <AvailabilityWindowForm
          itemId={itemId}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { AvailabilityWindowDialogProps };
export { AvailabilityWindowDialog };
