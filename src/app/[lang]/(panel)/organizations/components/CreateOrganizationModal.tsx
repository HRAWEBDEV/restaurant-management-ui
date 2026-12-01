"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function CreateOrganizationModal() {
  return (
    <Dialog open>
      <DialogContent
        data-testid="create-organization-modal"
        showCloseButton={false}
      >
        <DialogHeader>
          {/* placeholder — organization creation form will be completed later */}
          <DialogTitle />
          <DialogDescription />
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

export { CreateOrganizationModal };
