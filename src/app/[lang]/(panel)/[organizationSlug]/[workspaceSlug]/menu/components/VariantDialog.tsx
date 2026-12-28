"use client";

import { useState } from "react";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { ItemVariant } from "../schemas/catalog-item-schema";
import { VariantForm } from "./VariantForm";

type VariantDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The item whose variants are being edited. */
  itemId: string;
  /** The variant to edit, or `null` to create a new one. */
  variant: ItemVariant | null;
  /** The active workspace's currency and minor-unit exponent for the delta field. */
  workspaceCurrency: string;
  workspaceMinorUnits: number;
  dictionary: MenuDictionary["items"];
};

/**
 * Create/edit variant dialog. Hosts the form and closes itself after a
 * successful submit. In edit mode a history button stacks the variant's
 * activity dialog on top of the form — the create mode has no id yet, so
 * there is no history.
 */
function VariantDialog({
  open,
  onOpenChange,
  itemId,
  variant,
  workspaceCurrency,
  workspaceMinorUnits,
  dictionary,
}: VariantDialogProps) {
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const formDictionary = dictionary.editor.variantForm;

  const canViewActivity = variant !== null && canWorkspace("activity:read");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(28rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {variant
              ? formDictionary.editTitle
              : formDictionary.createTitle}
          </DialogTitle>
        </DialogHeader>
        <VariantForm
          itemId={itemId}
          variant={variant}
          currency={workspaceCurrency}
          minorUnits={workspaceMinorUnits}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
          footerLeading={
            canViewActivity ? (
              <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
            ) : undefined
          }
        />
      </DialogContent>
      {variant ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="item_variant"
          entityId={variant.id}
          entityLabel={dictionary.variantHistory.entityLabel}
          fieldLabels={dictionary.variantHistory.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { VariantDialogProps };
export { VariantDialog };
