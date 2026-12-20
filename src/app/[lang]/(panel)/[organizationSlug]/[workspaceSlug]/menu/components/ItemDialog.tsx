"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { MenuItem } from "../schemas/catalog-item-schema";
import { ItemForm } from "./ItemForm";
import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";

type ItemDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The item to edit, or `null` to create a new one. */
  item: MenuItem | null;
  dictionary: MenuDictionary["items"];
  workspaceCurrency: string;
  workspaceMinorUnits: number;
};

/**
 * Create/edit dialog. Hosts the form and closes itself after a successful
 * submit.
 */
function ItemDialog({
  open,
  onOpenChange,
  item,
  dictionary,
  workspaceCurrency,
  workspaceMinorUnits,
}: ItemDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,48rem)] w-[min(42rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="sr-only shrink-0">
          <DialogTitle>
            {item ? dictionary.form.editTitle : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-6">
          <ItemForm
            item={item}
            dictionary={dictionary}
            workspaceCurrency={workspaceCurrency}
            workspaceMinorUnits={workspaceMinorUnits}
            onSuccess={() => onOpenChange(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type { ItemDialogProps };
export { ItemDialog };
