"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useDictionary } from "@/services/dictionary-context";

function CreateOrganizationModal() {
  const { shared } = useDictionary();

  return (
    <Dialog open>
      <DialogContent
        data-testid="create-organization-modal"
        showCloseButton={false}
      >
        <DialogHeader>
          {/* placeholder — organization creation form will be completed later */}
          <DialogTitle className="sr-only">
            {shared.overlays.createOrganization.title}
          </DialogTitle>
          <DialogDescription />
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

export { CreateOrganizationModal };
