"use client";

import { useState } from "react";

import type {
  CatalogModifier,
  CatalogModifierGroup,
} from "../schemas/catalog-modifier-schema";
import { ModifierForm } from "./ModifierForm";
import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ModifierDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The group whose modifiers are being edited. */
  group: CatalogModifierGroup;
  /** The modifier to edit, or `null` to create a new one. */
  modifier: CatalogModifier | null;
  /** The active workspace's currency and minor-unit exponent for the delta field. */
  currency: string;
  minorUnits: number;
  dictionary: MenuDictionary["modifierGroups"];
};

/**
 * Create/edit dialog for a single modifier. Hosts the form and closes
 * itself after a successful submit. In edit mode a history button stacks
 * the modifier's activity dialog on top of the form — the create mode has
 * no id yet, so there is no history.
 */
function ModifierDialog({
  open,
  onOpenChange,
  group,
  modifier,
  currency,
  minorUnits,
  dictionary,
}: ModifierDialogProps) {
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const canViewActivity = modifier !== null && canWorkspace("activity:read");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {modifier
              ? dictionary.modifierForm.editTitle
              : dictionary.modifierForm.createTitle}
          </DialogTitle>
        </DialogHeader>
        <ModifierForm
          group={group}
          modifier={modifier}
          currency={currency}
          minorUnits={minorUnits}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
          footerLeading={
            canViewActivity ? (
              <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
            ) : undefined
          }
        />
      </DialogContent>
      {modifier ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="modifier"
          entityId={modifier.id}
          entityLabel={dictionary.modifierHistory.entityLabel}
          fieldLabels={dictionary.modifierHistory.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { ModifierDialogProps };
export { ModifierDialog };
