"use client";

import type { ReactNode } from "react";

import { CreateOrganizationModal } from "../organizations/components/CreateOrganizationModal";
import { useOrganizations } from "../organizations/services/organization-context";
import { useWorkspaces } from "../workspaces/services/workspace-context";

type ActiveWorkspaceGateProps = {
  children: ReactNode;
};

function ActiveWorkspaceGate({ children }: ActiveWorkspaceGateProps) {
  const { organizations, isSuccess: organizationsLoaded } = useOrganizations();
  const { workspaces, isSuccess: workspacesLoaded } = useWorkspaces();

  // loading states are covered by the list providers' loading overlays
  if (
    !organizationsLoaded ||
    !workspacesLoaded ||
    !organizations ||
    !workspaces
  ) {
    return null;
  }

  // a user without organizations cannot be redirected anywhere
  if (organizations.length === 0) {
    return <CreateOrganizationModal />;
  }

  return <>{children}</>;
}

export type { ActiveWorkspaceGateProps };
export { ActiveWorkspaceGate };
