"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { CatalogCategory } from "../schemas/catalog-category-schema";
import { CategoryForm } from "./CategoryForm";
import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";

type CategoryDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The category to edit, or `null` to create a new one. */
  category: CatalogCategory | null;
  dictionary: MenuDictionary["categories"];
};

/**
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
 */
function CategoryDialog({
  open,
  onOpenChange,
  category,
  dictionary,
}: CategoryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {category ? dictionary.form.editTitle : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <CategoryForm
          category={category}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { CategoryDialogProps };
export { CategoryDialog };
