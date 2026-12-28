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
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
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
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {item ? dictionary.form.editTitle : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <ItemForm
          item={item}
          dictionary={dictionary}
          workspaceCurrency={workspaceCurrency}
          workspaceMinorUnits={workspaceMinorUnits}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { ItemDialogProps };
export { ItemDialog };
