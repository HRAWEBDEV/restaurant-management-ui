"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { FullScreenError } from "@/components/FullScreenError";
import { LoadingOverlay } from "@/components/LoadingOverlay";
import { Spinner } from "@/components/ui/spinner";
import { useLogout } from "@/hooks/use-logout";

import {
  WORKSPACES_PATH,
  getWorkspaces,
  getWorkspacesErrorStatus,
} from "./workspace-service";
import {
  WorkspaceContext,
  type WorkspaceContextValue,
} from "./workspace-context";
import { useUser } from "../../services/user-context";

type WorkspaceProviderProps = {
  children: ReactNode;
};

function WorkspaceProvider({ children }: WorkspaceProviderProps) {
  const { logout } = useLogout();
  const { isSuccess: isUserInfoSuccess } = useUser();
  const isRedirecting = useRef(false);
  const { data, error, isLoading, isFetching, isError, isSuccess, refetch } =
    useQuery({
      queryKey: [WORKSPACES_PATH],
      queryFn: getWorkspaces,
      enabled: isUserInfoSuccess,
    });

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      workspaces: data?.workspaces ?? null,
      isLoading,
      isFetching,
      isError,
      isSuccess,
    }),
    [data, isLoading, isFetching, isError, isSuccess],
  );

  const isUnauthorized = Boolean(
    error && getWorkspacesErrorStatus(error) === 401,
  );

  useEffect(() => {
    if (isUnauthorized && !isRedirecting.current) {
      isRedirecting.current = true;
      logout();
    }
  }, [isUnauthorized, logout]);

  if (isUnauthorized) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (error) {
    return <FullScreenError onRetry={() => refetch()} />;
  }

  if (isLoading) {
    return (
      <>
        <WorkspaceContext.Provider value={value}>
          {children}
        </WorkspaceContext.Provider>
        <LoadingOverlay />
      </>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export type { WorkspaceProviderProps };
export { WorkspaceProvider };
