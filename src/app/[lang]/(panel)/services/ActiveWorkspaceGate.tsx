"use client";

import type { ReactNode } from "react";

import { CreateOrganizationModal } from "../organizations/components/CreateOrganizationModal";
import { useOrganizations } from "../organizations/services/organization-context";

type ActiveWorkspaceGateProps = {
  children: ReactNode;
};

function ActiveWorkspaceGate({ children }: ActiveWorkspaceGateProps) {
  const { organizations, isSuccess: organizationsLoaded } = useOrganizations();

  // loading states are covered by the list providers' loading overlays
  const showCreateOrganizationOverlay =
    organizationsLoaded && organizations?.length === 0;

  return (
    <>
      {children}
      {showCreateOrganizationOverlay ? <CreateOrganizationModal /> : null}
    </>
  );
}

export type { ActiveWorkspaceGateProps };
export { ActiveWorkspaceGate };
