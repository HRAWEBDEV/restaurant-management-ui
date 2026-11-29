import { createContext, useContext } from "react";

import type { GetWorkspacesResponse } from "./workspace-service";

import { OutOfContextError } from "@/utils/out-of-context";

type WorkspaceContextValue = {
  workspaces: GetWorkspacesResponse["workspaces"] | null;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  isSuccess: boolean;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function useWorkspaces(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new OutOfContextError("useWorkspaces", "WorkspaceProvider");
  }

  return context;
}

export type { WorkspaceContextValue };
export { WorkspaceContext, useWorkspaces };
