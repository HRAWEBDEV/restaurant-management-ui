"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useDictionary } from "@/services/dictionary-context";

function WorkspacePickerModal() {
  const { shared } = useDictionary();

  return (
    <Dialog open>
      <DialogContent
        data-testid="workspace-picker-modal"
        showCloseButton={false}
      >
        <DialogHeader>
          {/* placeholder — picker content will be completed later */}
          <DialogTitle className="sr-only">
            {shared.overlays.workspacePicker.title}
          </DialogTitle>
          <DialogDescription />
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

export { WorkspacePickerModal };
