"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";

import type { PanelOrganization } from "../organizations/services/organization-service";
import type { PanelWorkspace } from "../workspaces/services/workspace-service";

import {
  ActiveWorkspaceContext,
  type ActiveWorkspaceContextValue,
} from "./active-workspace-context";

type ActiveWorkspaceProviderProps = {
  children: ReactNode;
};

function ActiveWorkspaceProvider({ children }: ActiveWorkspaceProviderProps) {
  const [activeOrganization, setActiveOrganizationState] =
    useState<PanelOrganization | null>(null);
  const [activeWorkspace, setActiveWorkspaceState] =
    useState<PanelWorkspace | null>(null);

  const setActiveOrganization = useCallback(
    (organization: PanelOrganization) => {
      setActiveOrganizationState(organization);
    },
    [],
  );

  const setActiveWorkspace = useCallback((workspace: PanelWorkspace) => {
    setActiveWorkspaceState(workspace);
  }, []);

  const value = useMemo<ActiveWorkspaceContextValue>(
    () => ({
      activeOrganization,
      activeWorkspace,
      setActiveOrganization,
      setActiveWorkspace,
    }),
    [
      activeOrganization,
      activeWorkspace,
      setActiveOrganization,
      setActiveWorkspace,
    ],
  );

  return (
    <ActiveWorkspaceContext.Provider value={value}>
      {children}
    </ActiveWorkspaceContext.Provider>
  );
}

export type { ActiveWorkspaceProviderProps };
export { ActiveWorkspaceProvider };
