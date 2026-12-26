"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";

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
 * successful submit.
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
  const formDictionary = dictionary.editor.variantForm;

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
        />
      </DialogContent>
    </Dialog>
  );
}

export type { VariantDialogProps };
export { VariantDialog };
