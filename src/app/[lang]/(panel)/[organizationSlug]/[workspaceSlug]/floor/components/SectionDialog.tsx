"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { FloorSection } from "../schemas/floor-section-schema";
import type { Dictionary as FloorDictionary } from "@/internalization/dictionaries/floor/dictionary";
import { SectionForm } from "./SectionForm";

type SectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The section to edit, or `null` to create a new one. */
  section: FloorSection | null;
  dictionary: FloorDictionary["sections"];
};

/**
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
 */
function SectionDialog({
  open,
  onOpenChange,
  section,
  dictionary,
}: SectionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {section
              ? dictionary.form.editTitle
              : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <SectionForm
          section={section}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { SectionDialogProps };
export { SectionDialog };
