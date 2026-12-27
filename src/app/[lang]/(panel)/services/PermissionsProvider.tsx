"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { FullScreenError } from "@/components/FullScreenError";
import { LoadingOverlay } from "@/components/LoadingOverlay";
import { Spinner } from "@/components/ui/spinner";
import { useLogout } from "@/hooks/use-logout";

import { useActiveWorkspace } from "./active-workspace-context";
import { useUser } from "./user-context";
import { useWorkspaces } from "../workspaces/services/workspace-context";
import {
  WORKSPACES_PATH,
  getWorkspace,
} from "../workspaces/services/workspace-service";
import {
  PERMISSIONS_PATH,
  getPermissions,
  getPermissionsErrorStatus,
  getRoleGrants,
  hasRolePermission,
  type OrganizationRole,
  type Permission,
  type PermissionsLevels,
  type PermissionLevel,
  type Role,
  type WorkspaceRole,
} from "../workspaces/services/permission-service";

import {
  PermissionsContext,
  type PermissionsContextValue,
} from "./permissions-context";

type PermissionsProviderProps = {
  children: ReactNode;
};

function PermissionsProvider({ children }: PermissionsProviderProps) {
  const { logout } = useLogout();
  const { isSuccess: isUserInfoSuccess } = useUser();
  const { activeOrganization, activeWorkspace } = useActiveWorkspace();
  const { workspaces } = useWorkspaces();
  const isRedirecting = useRef(false);

  const { data, error, isLoading, isFetching, isError, isSuccess, refetch } =
    useQuery({
      queryKey: [PERMISSIONS_PATH],
      queryFn: getPermissions,
      enabled: isUserInfoSuccess,
      staleTime: Infinity,
    });

  const activeWorkspaceId = activeWorkspace?.id ?? null;

  const {
    data: workspaceMembershipRole,
    isLoading: isWorkspaceRoleLoading,
    isError: isWorkspaceRoleError,
    refetch: refetchWorkspaceRole,
  } = useQuery({
    queryKey: [WORKSPACES_PATH, activeWorkspaceId, "role"],
    queryFn: async (): Promise<WorkspaceRole | null> => {
      if (!activeWorkspaceId) return null;

      const response = await getWorkspace(activeWorkspaceId);

      return response.workspaceMembership?.role ?? null;
    },
    enabled: activeWorkspaceId !== null,
  });

  const activeOrganizationRole = useMemo<OrganizationRole | null>(() => {
    if (!activeOrganization || !workspaces) return null;

    const entry = workspaces.find(
      (item) => item.workspace.organizationId === activeOrganization.id
    );

    return entry?.member.role ?? null;
  }, [activeOrganization, workspaces]);

  // Mirrors the engine's workspaceRoleMiddleware: organization owners hold
  // the implicit workspace admin role on every workspace of their
  // organization, even without an explicit workspace membership row — the
  // middleware short-circuits to admin before the membership row is read.
  const activeWorkspaceRole = useMemo<WorkspaceRole | null>(() => {
    if (!activeWorkspaceId) return null;

    if (activeOrganizationRole === "owner") return "admin";

    return workspaceMembershipRole ?? null;
  }, [activeWorkspaceId, activeOrganizationRole, workspaceMembershipRole]);

  const value = useMemo<PermissionsContextValue>(() => {
    const levels: PermissionsLevels | null = data?.levels ?? null;

    const getRolePermissions = ((level: PermissionLevel, role: string) =>
      levels ? getRoleGrants(levels, level, role as Role) : []) as unknown as PermissionsContextValue["getRolePermissions"];

    const hasPermission = ((level: PermissionLevel, permission: string, role: string) =>
      levels
        ? hasRolePermission(levels, level, permission as Permission, role as Role)
        : false) as unknown as PermissionsContextValue["hasPermission"];

    const canOrganization = ((
      permission: Parameters<PermissionsContextValue["canOrganization"]>[0],
      role?: Parameters<PermissionsContextValue["canOrganization"]>[1],
    ) => {
      const effectiveRole = role ?? activeOrganizationRole;

      return effectiveRole
        ? hasPermission("organization", permission, effectiveRole)
        : false;
    }) as PermissionsContextValue["canOrganization"];

    const canWorkspace = ((
      permission: Parameters<PermissionsContextValue["canWorkspace"]>[0]
    ) =>
      activeWorkspaceRole
        ? hasPermission("workspace", permission, activeWorkspaceRole)
        : false) as PermissionsContextValue["canWorkspace"];

    const can = ((
      permission: Parameters<PermissionsContextValue["can"]>[0]
    ) =>
      canOrganization(
        permission as Parameters<PermissionsContextValue["canOrganization"]>[0]
      ) ||
      canWorkspace(
        permission as Parameters<PermissionsContextValue["canWorkspace"]>[0]
      )) as PermissionsContextValue["can"];

    return {
      levels,
      isLoading,
      isFetching,
      isError,
      isSuccess,
      activeOrganizationRole,
      activeWorkspaceRole: activeWorkspaceRole ?? null,
      isWorkspaceRoleLoading,
      getRolePermissions,
      hasPermission,
      canOrganization,
      canWorkspace,
      can,
    };
  }, [
    data,
    isLoading,
    isFetching,
    isError,
    isSuccess,
    activeOrganizationRole,
    activeWorkspaceRole,
    isWorkspaceRoleLoading,
  ]);

  const isUnauthorized = Boolean(
    error && getPermissionsErrorStatus(error) === 401
  );

  useEffect(() => {
    if (isUnauthorized && !isRedirecting.current) {
      isRedirecting.current = true;
      logout();
    }
  }, [isUnauthorized, logout]);

  if (error && !isUnauthorized) {
    return <FullScreenError onRetry={() => refetch()} />;
  }

  // The active workspace's role drives every canWorkspace decision — when it
  // cannot be resolved, permission checks would silently deny everything,
  // which is the same class of failure as a failed catalog fetch.
  if (isWorkspaceRoleError && !isUnauthorized) {
    return <FullScreenError onRetry={() => refetchWorkspaceRole()} />;
  }

  // children stay mounted; these overlays are rendered on top of them
  const overlay = isUnauthorized ? (
    <div className="flex min-h-svh items-center justify-center">
      <Spinner className="size-8" />
    </div>
  ) : isLoading ? (
    <LoadingOverlay />
  ) : null;

  return (
    <PermissionsContext.Provider value={value}>
      {children}
      {overlay}
    </PermissionsContext.Provider>
  );
}

export type { PermissionsProviderProps };
export { PermissionsProvider };
