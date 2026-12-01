import { createContext, useContext } from "react";

import type { PanelOrganization } from "../organizations/services/organization-service";
import type { PanelWorkspace } from "../workspaces/services/workspace-service";

import { OutOfContextError } from "@/utils/out-of-context";

type ActiveWorkspaceContextValue = {
  activeOrganization: PanelOrganization | null;
  activeWorkspace: PanelWorkspace | null;
  setActiveOrganization: (organization: PanelOrganization) => void;
  setActiveWorkspace: (workspace: PanelWorkspace) => void;
};

const ActiveWorkspaceContext =
  createContext<ActiveWorkspaceContextValue | null>(null);

function useActiveWorkspace(): ActiveWorkspaceContextValue {
  const context = useContext(ActiveWorkspaceContext);

  if (!context) {
    throw new OutOfContextError(
      "useActiveWorkspace",
      "ActiveWorkspaceProvider",
    );
  }

  return context;
}

export type { ActiveWorkspaceContextValue };
export { ActiveWorkspaceContext, useActiveWorkspace };
