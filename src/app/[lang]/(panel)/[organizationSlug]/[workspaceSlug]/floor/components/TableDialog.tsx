"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { Dictionary as FloorDictionary } from "@/internalization/dictionaries/floor/dictionary";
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
 */
function TableDialog({
  open,
  onOpenChange,
  table,
  sections,
  dictionary,
}: TableDialogProps) {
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
        />
      </DialogContent>
    </Dialog>
  );
}

export type { TableDialogProps };
export { TableDialog };
