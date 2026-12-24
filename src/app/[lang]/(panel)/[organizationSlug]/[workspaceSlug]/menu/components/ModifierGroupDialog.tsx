"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { CatalogModifierGroup } from "../schemas/catalog-modifier-schema";
import { ModifierGroupForm } from "./ModifierGroupForm";
import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";

type ModifierGroupDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The group to edit, or `null` to create a new one. */
  group: CatalogModifierGroup | null;
  dictionary: MenuDictionary["modifierGroups"];
};

/**
 * Create/edit dialog. Hosts the form and closes itself after a successful
 * submit.
 */
function ModifierGroupDialog({
  open,
  onOpenChange,
  group,
  dictionary,
}: ModifierGroupDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {group ? dictionary.form.editTitle : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <ModifierGroupForm
          group={group}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { ModifierGroupDialogProps };
export { ModifierGroupDialog };
