"use client";

import { useState } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";

import type { InventorySupplier } from "../schemas/inventory-supplier-schema";
import { SupplierForm } from "./SupplierForm";
import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";

type SupplierDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The supplier to edit, or `null` to create a new one. */
  supplier: InventorySupplier | null;
  dictionary: InventoryDictionary["suppliers"];
};

/**
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
 * In edit mode a history button stacks the supplier's activity dialog on
 * top of the form — the create mode has no id yet, so there is no history.
 */
function SupplierDialog({
  open,
  onOpenChange,
  supplier,
  dictionary,
}: SupplierDialogProps) {
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const canViewActivity = supplier !== null && canWorkspace("activity:read");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {supplier
              ? dictionary.form.editTitle
              : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <SupplierForm
          supplier={supplier}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
          footerLeading={
            canViewActivity ? (
              <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
            ) : undefined
          }
        />
      </DialogContent>
      {supplier ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="supplier"
          entityId={supplier.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { SupplierDialogProps };
export { SupplierDialog };
