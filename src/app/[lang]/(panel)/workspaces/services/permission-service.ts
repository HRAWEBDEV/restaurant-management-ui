import { isAxiosError } from "axios";
import { z } from "zod";

import type { ApiJsonResponse } from "@/api-spec/api-operations";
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

/**
 * The engine's workspace permission vocabulary: the workspace-management
 * strings plus the full pre-declared domain catalog, mirrored from the
 * engine's src/utils/roles-permissions/ files (workspacePermissions.ts for
 * the level strings, domainPermissions.ts for the domains) in their own
 * order. Extend when a domain gains permissions — never invent strings.
 */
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
  "catalog:category:create",
  "catalog:category:update",
  "catalog:category:delete",
  "catalog:item:create",
  "catalog:item:update",
  "catalog:item:delete",
  "catalog:modifier:create",
  "catalog:modifier:update",
  "catalog:modifier:delete",
  "catalog:tax:create",
  "catalog:tax:update",
  "catalog:tax:delete",
  "catalog:availability:create",
  "catalog:availability:update",
  "catalog:availability:delete",
  "catalog:price:update",
  "catalog:station:create",
  "catalog:station:update",
  "catalog:station:delete",
  "inventory:read",
  "inventory:ingredient:create",
  "inventory:ingredient:update",
  "inventory:ingredient:delete",
  "inventory:recipe:create",
  "inventory:recipe:update",
  "inventory:recipe:delete",
  "inventory:supplier:create",
  "inventory:supplier:update",
  "inventory:supplier:delete",
  "inventory:purchase:create",
  "inventory:purchase:update",
  "inventory:purchase:delete",
  "inventory:count:create",
  "inventory:count:update",
  "inventory:waste:record",
  "inventory:adjust:create",
  "floor:read",
  "floor:section:create",
  "floor:section:update",
  "floor:section:delete",
  "floor:section:restore",
  "floor:table:create",
  "floor:table:update",
  "floor:table:delete",
  "floor:table:restore",
  "floor:table:merge",
  "floor:table:split",
  "floor:reservation:create",
  "floor:reservation:update",
  "floor:reservation:delete",
  "order:read",
  "order:create",
  "order:edit",
  "order:cancel",
  "order:item:add",
  "order:item:void",
  "order:item:comp",
  "order:discount:apply",
  "order:check:create",
  "order:check:update",
  "order:check:delete",
  "kitchen:read",
  "kitchen:ticket:bump",
  "kitchen:ticket:recall",
  "kitchen:ticket:reroute",
  "kitchen:station:create",
  "kitchen:station:update",
  "kitchen:station:delete",
  "payment:read",
  "payment:capture",
  "payment:refund",
  "payment:void",
  "payment:drawer:open",
  "payment:drawer:close",
  "payment:drawer:count",
  "payment:eod:close",
  "staff:read",
  "staff:manage",
  "labor:clock",
  "labor:schedule:create",
  "labor:schedule:update",
  "labor:schedule:delete",
  "labor:tips:manage",
  "report:read",
  "activity:read",
  "event:read",
  "webhook:manage",
] as const;

type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];
type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];
type Role = OrganizationRole | WorkspaceRole;
type OrganizationPermission = (typeof ORGANIZATION_PERMISSIONS)[number];
type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[number];
type Permission = OrganizationPermission | WorkspacePermission;
type PermissionLevel = "organization" | "workspace";

/**
 * Role grants as the engine's permission catalog emits them: every role key
 * of the level may be present, but a role without grants may be omitted —
 * hence `partialRecord` rather than `record` (zod's `record` infers every
 * literal key as required, which the engine does not guarantee).
 */
const organizationRoleGrantsSchema = z.partialRecord(
  z.enum(ORGANIZATION_ROLES),
  z.array(z.string())
);

const workspaceRoleGrantsSchema = z.partialRecord(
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

type GetPermissionsResponse = ApiJsonResponse<"getPermissions">;
type PermissionsLevels = GetPermissionsResponse["levels"];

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
