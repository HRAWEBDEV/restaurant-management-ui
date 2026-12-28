"use client";

import { useState } from "react";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { MenuItem } from "../schemas/catalog-item-schema";
import { ItemForm } from "./ItemForm";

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
 * In edit mode a history button stacks the item's activity dialog on top
 * of the form — the create mode has no id yet, so there is no history.
 */
function ItemDialog({
  open,
  onOpenChange,
  item,
  dictionary,
  workspaceCurrency,
  workspaceMinorUnits,
}: ItemDialogProps) {
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const canViewActivity = item !== null && canWorkspace("activity:read");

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
          footerLeading={
            canViewActivity ? (
              <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
            ) : undefined
          }
        />
      </DialogContent>
      {item ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="menu_item"
          entityId={item.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { ItemDialogProps };
export { ItemDialog };
