"use client";

import type { ReactNode } from "react";

import { usePermissions } from "../services/permissions-context";
import type { WorkspacePermission } from "../workspaces/services/permission-service";

import { AccessDenied } from "./AccessDenied";

type PermissionGateProps = {
  /** The workspace-level permission that opens the gated content. */
  permission: WorkspacePermission;
  children: ReactNode;
};

/**
 * Renders `children` only while the caller's active workspace role grants
 * `permission`; otherwise renders `AccessDenied`. While the permission
 * catalog or the active workspace role is still loading it renders nothing —
 * a denial before the state resolves would be wrong, and the provider keeps
 * a loading overlay up during the catalog fetch anyway.
 *
 * Pages mount it around their client content so a deep link to a page the
 * caller cannot read never fires that page's queries.
 */
function PermissionGate({ permission, children }: PermissionGateProps) {
  const { canWorkspace, isLoading, isWorkspaceRoleLoading } = usePermissions();

  if (isLoading || isWorkspaceRoleLoading) return null;

  if (!canWorkspace(permission)) return <AccessDenied />;

  return <>{children}</>;
}

export type { PermissionGateProps };
export { PermissionGate };
