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
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="sr-only shrink-0">
          <DialogTitle>{dictionary.createTitle}</DialogTitle>
          <DialogDescription>{dictionary.createDescription}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-6">
          <WorkspaceForm
            workspaceId={null}
            onCreated={() => onOpenChange(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export { WorkspaceDialog };
export type { WorkspaceDialogProps };
