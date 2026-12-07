import {
  PermissionsContext,
  type PermissionsContextValue,
} from "@/app/[lang]/(panel)/services/permissions-context";
import {
  ORGANIZATION_PERMISSIONS,
  WORKSPACE_PERMISSIONS,
  getPermissionsResponseSchema,
  getRoleGrants,
  hasRolePermission,
  type OrganizationRole,
  type Permission,
  type PermissionLevel,
  type Role,
  type WorkspaceRole,
} from "@/app/[lang]/(panel)/workspaces/services/permission-service";

/**
 * Mirrors the engine's role→permission maps (`organizationPermissions.ts` /
 * `workspacePermissions.ts`): organization owners hold every organization
 * permission, organization admins only `organization:user:create`, and
 * workspace admins hold every workspace permission. Members hold nothing.
 */
const levels = getPermissionsResponseSchema.parse({
  levels: {
    organization: {
      roles: {
        owner: ORGANIZATION_PERMISSIONS,
        admin: ["organization:user:create"],
        member: [],
      },
    },
    workspace: {
      roles: {
        admin: WORKSPACE_PERMISSIONS,
        member: [],
      },
    },
  },
}).levels;

export type PermissionsStubOptions = {
  organizationRole?: OrganizationRole | null;
  workspaceRole?: WorkspaceRole | null;
};

/**
 * Builds a `PermissionsContextValue` for tests, resolved against the real
 * permission maps instead of hitting the API. Roles default to owner/admin so
 * gated controls behave as if the caller were fully privileged.
 */
function createPermissionsContextValue({
  organizationRole = "owner",
  workspaceRole = "admin",
}: PermissionsStubOptions = {}): PermissionsContextValue {
  const hasPermission = (
    level: PermissionLevel,
    permission: Permission,
    role: Role,
  ): boolean => hasRolePermission(levels, level, permission, role);

  const canOrganization = ((
    permission: Parameters<PermissionsContextValue["canOrganization"]>[0],
    role?: Parameters<PermissionsContextValue["canOrganization"]>[1],
  ) => {
    const effectiveRole = role ?? organizationRole;

    return effectiveRole
      ? hasRolePermission(levels, "organization", permission, effectiveRole)
      : false;
  }) as PermissionsContextValue["canOrganization"];

  const canWorkspace = (permission: Parameters<
    PermissionsContextValue["canWorkspace"]
  >[0]) =>
    workspaceRole
      ? hasRolePermission(levels, "workspace", permission, workspaceRole)
      : false;

  const can = ((permission: Parameters<
    PermissionsContextValue["can"]
  >[0]) =>
    canOrganization(
      permission as Parameters<PermissionsContextValue["canOrganization"]>[0],
    ) ||
    canWorkspace(
      permission as Parameters<PermissionsContextValue["canWorkspace"]>[0],
    )) as PermissionsContextValue["can"];

  return {
    levels,
    isLoading: false,
    isFetching: false,
    isError: false,
    isSuccess: true,
    activeOrganizationRole: organizationRole,
    activeWorkspaceRole: workspaceRole,
    isWorkspaceRoleLoading: false,
    getRolePermissions: ((level: PermissionLevel, role: Role) =>
      getRoleGrants(
        levels,
        level,
        role,
      )) as unknown as PermissionsContextValue["getRolePermissions"],
    hasPermission:
      hasPermission as unknown as PermissionsContextValue["hasPermission"],
    canOrganization,
    canWorkspace,
    can,
  };
}

export type { PermissionsContextValue };
export { createPermissionsContextValue, PermissionsContext };
