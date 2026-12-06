import { isAxiosError } from "axios";
import { z } from "zod";

import { api } from "@/utils/axios";

const ORGANIZATION_ROLES = ["owner", "admin", "member"] as const;
const WORKSPACE_ROLES = ["admin", "member"] as const;

const ORGANIZATION_PERMISSIONS = [
  "organization:read",
  "organization:update",
  "organization:delete",
  "organization:member:read",
  "organization:member:invite",
  "organization:member:update",
  "organization:member:remove",
  "organization:invitation:read",
  "organization:invitation:revoke",
  "organization:user:create",
  "workspace:create",
  "workspace:read",
  "workspace:update",
  "workspace:delete",
  "workspace:member:manage",
  "billing:read",
  "billing:manage",
] as const;

const WORKSPACE_PERMISSIONS = [
  "workspace:read",
  "workspace:update",
  "workspace:delete",
  "workspace:member:read",
  "workspace:member:add",
  "workspace:member:update",
  "workspace:member:remove",
  "workspace:setting:read",
  "workspace:setting:update",
  "catalog:read",
  "catalog:manage",
  "catalog:category:create",
  "catalog:category:update",
  "catalog:category:delete",
  "catalog:tax:create",
  "catalog:tax:update",
  "catalog:tax:delete",
  "floor:read",
  "floor:manage",
  "order:read",
  "order:create",
  "order:update",
  "order:void",
  "order:comp",
  "order:discount",
  "kitchen:read",
  "kitchen:manage",
  "inventory:read",
  "inventory:manage",
  "staff:read",
  "staff:manage",
  "payment:read",
  "payment:create",
  "payment:refund",
  "report:read",
] as const;

type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];
type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];
type Role = OrganizationRole | WorkspaceRole;
type OrganizationPermission = (typeof ORGANIZATION_PERMISSIONS)[number];
type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[number];
type Permission = OrganizationPermission | WorkspacePermission;
type PermissionLevel = "organization" | "workspace";

const organizationRoleGrantsSchema = z.record(
  z.enum(ORGANIZATION_ROLES),
  z.array(z.string())
);

const workspaceRoleGrantsSchema = z.record(
  z.enum(WORKSPACE_ROLES),
  z.array(z.string())
);

const getPermissionsResponseSchema = z.object({
  levels: z.object({
    organization: z.object({
      roles: organizationRoleGrantsSchema,
    }),
    workspace: z.object({
      roles: workspaceRoleGrantsSchema,
    }),
  }),
});

type PermissionsLevels = z.infer<typeof getPermissionsResponseSchema>["levels"];
type GetPermissionsResponse = z.infer<typeof getPermissionsResponseSchema>;

const PERMISSIONS_PATH = "/v1/permissions";

type GetPermissionsErrorStatus = 401;

function getPermissionsErrorStatus(
  error: unknown
): GetPermissionsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401) return status;

  return null;
}

async function getPermissions(): Promise<GetPermissionsResponse> {
  const { data } = await api.get(PERMISSIONS_PATH);

  return getPermissionsResponseSchema.parse(data);
}

function getRoleGrants(
  levels: PermissionsLevels,
  level: PermissionLevel,
  role: Role
): string[] {
  const roles = levels[level].roles as Record<string, string[] | undefined>;

  return roles[role] ?? [];
}

function hasRolePermission(
  levels: PermissionsLevels,
  level: PermissionLevel,
  permission: Permission,
  role: Role
): boolean {
  return getRoleGrants(levels, level, role).includes(permission);
}

export {
  ORGANIZATION_PERMISSIONS,
  ORGANIZATION_ROLES,
  PERMISSIONS_PATH,
  WORKSPACE_PERMISSIONS,
  WORKSPACE_ROLES,
  getPermissions,
  getPermissionsErrorStatus,
  getPermissionsResponseSchema,
  getRoleGrants,
  hasRolePermission,
  organizationRoleGrantsSchema,
  workspaceRoleGrantsSchema,
};
export type {
  GetPermissionsErrorStatus,
  GetPermissionsResponse,
  OrganizationPermission,
  OrganizationRole,
  Permission,
  PermissionLevel,
  PermissionsLevels,
  Role,
  WorkspacePermission,
  WorkspaceRole,
};
