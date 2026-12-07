import { createContext, useContext } from "react";

import type {
  GetPermissionsResponse,
  OrganizationPermission,
  OrganizationRole,
  Permission,
  WorkspacePermission,
  WorkspaceRole,
} from "../workspaces/services/permission-service";

import { OutOfContextError } from "@/utils/out-of-context";

type GetRolePermissions = {
  (level: "organization", role: OrganizationRole): string[];
  (level: "workspace", role: WorkspaceRole): string[];
};

type HasPermission = {
  (level: "organization", permission: OrganizationPermission, role: OrganizationRole): boolean;
  (level: "workspace", permission: WorkspacePermission, role: WorkspaceRole): boolean;
};

type CanOrganization = (
  permission: OrganizationPermission,
  role?: OrganizationRole,
) => boolean;

type CanWorkspace = (permission: WorkspacePermission) => boolean;

type Can = (permission: Permission) => boolean;

type PermissionsContextValue = {
  levels: GetPermissionsResponse["levels"] | null;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  isSuccess: boolean;
  activeOrganizationRole: OrganizationRole | null;
  activeWorkspaceRole: WorkspaceRole | null;
  isWorkspaceRoleLoading: boolean;
  getRolePermissions: GetRolePermissions;
  hasPermission: HasPermission;
  canOrganization: CanOrganization;
  canWorkspace: CanWorkspace;
  can: Can;
};

const PermissionsContext = createContext<PermissionsContextValue | null>(null);

function usePermissions(): PermissionsContextValue {
  const context = useContext(PermissionsContext);

  if (!context) {
    throw new OutOfContextError("usePermissions", "PermissionsProvider");
  }

  return context;
}

export type {
  Can,
  CanOrganization,
  CanWorkspace,
  GetRolePermissions,
  HasPermission,
  PermissionsContextValue,
};
export { PermissionsContext, usePermissions };
