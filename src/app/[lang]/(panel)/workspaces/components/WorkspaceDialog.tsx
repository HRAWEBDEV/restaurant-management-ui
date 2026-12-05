"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDictionary } from "@/services/dictionary-context";

import { WorkspaceForm } from "./WorkspaceForm";

type WorkspaceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Create-workspace dialog. Always renders the form in create mode
 * (`workspaceId: null`) and closes itself after a successful creation.
 */
function WorkspaceDialog({ open, onOpenChange }: WorkspaceDialogProps) {
  const { shared } = useDictionary();
  const dictionary = shared.workspace;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader className="sr-only">
          <DialogTitle>{dictionary.createTitle}</DialogTitle>
          <DialogDescription>{dictionary.createDescription}</DialogDescription>
        </DialogHeader>
        <WorkspaceForm
          workspaceId={null}
          onCreated={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export { WorkspaceDialog };
export type { WorkspaceDialogProps };
