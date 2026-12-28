"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { InventoryIngredient } from "../schemas/inventory-ingredient-schema";
import { IngredientForm } from "./IngredientForm";
import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";

type IngredientDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The ingredient to edit, or `null` to create a new one. */
  ingredient: InventoryIngredient | null;
  dictionary: InventoryDictionary["ingredients"];
  /** The active workspace's currency and minor-unit exponent for the cost field. */
  workspaceCurrency: string;
  workspaceMinorUnits: number;
};

/**
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
 */
function IngredientDialog({
  open,
  onOpenChange,
  ingredient,
  dictionary,
  workspaceCurrency,
  workspaceMinorUnits,
}: IngredientDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {ingredient
              ? dictionary.form.editTitle
              : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <IngredientForm
          ingredient={ingredient}
          dictionary={dictionary}
          workspaceCurrency={workspaceCurrency}
          workspaceMinorUnits={workspaceMinorUnits}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { IngredientDialogProps };
export { IngredientDialog };
