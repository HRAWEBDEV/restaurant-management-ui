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
 * Create/edit dialog. Hosts the form and closes itself after a successful
 * submit.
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
        <DialogHeader className="sr-only shrink-0">
          <DialogTitle>
            {category ? dictionary.form.editTitle : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-6">
          <CategoryForm
            category={category}
            dictionary={dictionary}
            onSuccess={() => onOpenChange(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type { CategoryDialogProps };
export { CategoryDialog };
