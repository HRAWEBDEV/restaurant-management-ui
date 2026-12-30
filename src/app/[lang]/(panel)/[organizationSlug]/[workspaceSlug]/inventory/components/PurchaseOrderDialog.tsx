"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { PurchaseOrderForm } from "./PurchaseOrderForm";

type PurchaseOrderDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dictionary: InventoryDictionary["purchaseOrders"];
};

/**
 * Create dialog. Purchase orders are never edited — the engine has no
 * update route — so this dialog only creates; transitions and receiving
 * live in the detail dialog.
 */
function PurchaseOrderDialog({
  open,
  onOpenChange,
  dictionary,
}: PurchaseOrderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(38rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>{dictionary.form.createTitle}</DialogTitle>
        </DialogHeader>
        <PurchaseOrderForm
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { PurchaseOrderDialogProps };
export { PurchaseOrderDialog };
