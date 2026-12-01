"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function WorkspacePickerModal() {
  return (
    <Dialog open>
      <DialogContent
        data-testid="workspace-picker-modal"
        showCloseButton={false}
      >
        <DialogHeader>
          {/* placeholder — picker content will be completed later */}
          <DialogTitle />
          <DialogDescription />
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

export { WorkspacePickerModal };
