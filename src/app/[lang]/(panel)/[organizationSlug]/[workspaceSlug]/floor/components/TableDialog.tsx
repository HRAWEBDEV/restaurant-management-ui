"use client";

import { useState } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";

import type { Dictionary as FloorDictionary } from "@/internalization/dictionaries/floor/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import type { FloorSection } from "../schemas/floor-section-schema";
import type { FloorTable } from "../schemas/floor-table-schema";
import { TableForm } from "./TableForm";

type TableDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The table to edit, or `null` to create a new one. */
  table: FloorTable | null;
  /** The workspace's active sections, offered for assignment. */
  sections: FloorSection[];
  dictionary: FloorDictionary["tables"];
};

/**
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
 * In edit mode a history button stacks the table's activity dialog on top
 * of the form — the create mode has no id yet, so there is no history.
 */
function TableDialog({
  open,
  onOpenChange,
  table,
  sections,
  dictionary,
}: TableDialogProps) {
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const canViewActivity = table !== null && canWorkspace("activity:read");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {table
              ? dictionary.form.editTitle
              : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <TableForm
          table={table}
          sections={sections}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
          footerLeading={
            canViewActivity ? (
              <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
            ) : undefined
          }
        />
      </DialogContent>
      {table ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="floor_table"
          entityId={table.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { TableDialogProps };
export { TableDialog };
