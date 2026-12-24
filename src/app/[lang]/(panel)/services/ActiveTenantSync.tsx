"use client";

import { useLayoutEffect, useRef } from "react";
import { useQueryClient, type Query } from "@tanstack/react-query";

import { setActiveTenant } from "@/services/tenant-headers";

import { ORGANIZATIONS_PATH } from "../organizations/services/organization-service";
import {
  WORKSPACES_PATH,
} from "../workspaces/services/workspace-service";
import { USER_INFO_PATH } from "../user/services/user-service";

type ActiveTenantSyncProps = {
  organizationId: string | null;
  workspaceId: string | null;
};

function tenantKey(organizationId: string | null, workspaceId: string | null) {
  return `${organizationId ?? ""}|${workspaceId ?? ""}`;
}

// Identity queries hold cross-tenant user data (the signed-in user, the user's
// organizations, and the user's workspace memberships). They are not scoped by
// the tenant headers, and the active tenant itself is derived from them —
// clearing them on a tenant change would collapse the active tenant to null
// and re-trigger the clear in an endless loop.
const IDENTITY_QUERY_ROOTS = new Set<string>([
  USER_INFO_PATH,
  ORGANIZATIONS_PATH,
  WORKSPACES_PATH,
]);

function isIdentityQuery(query: Query): boolean {
  const [root] = query.queryKey;

  return (
    query.queryKey.length === 1 &&
    typeof root === "string" &&
    IDENTITY_QUERY_ROOTS.has(root)
  );
}

// Mounted as a sibling BEFORE the panel children. useLayoutEffect runs during
// the layout phase — before every passive effect (React Query subscribes and
// fetches there) and before this sibling subtree's own effects, so the holder
// is always ahead of any mount-time request.
//
// Query keys across the app do not carry the tenant ids (they are scoped by
// the x-organization-id / x-workspace-id headers instead), so the same key
// resolves to different server data per tenant. Whenever the active tenant
// changes, every cached query was fetched with the previous tenant's headers
// — remove them so nothing stale is served and observers refetch with the
// new headers already in place. Identity queries (see above) are kept.
function ActiveTenantSync({
  organizationId,
  workspaceId,
}: ActiveTenantSyncProps) {
  const queryClient = useQueryClient();
  const previousTenantRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    setActiveTenant({ organizationId, workspaceId });

    const nextTenant = tenantKey(organizationId, workspaceId);
    const previousTenant = previousTenantRef.current;
    previousTenantRef.current = nextTenant;

    // Skip the initial mount — nothing cached under a previous tenant yet.
    if (previousTenant === null || previousTenant === nextTenant) return;

    queryClient.removeQueries({ predicate: (query) => !isIdentityQuery(query) });
  }, [organizationId, workspaceId, queryClient]);

  return null;
}

export type { ActiveTenantSyncProps };
export { ActiveTenantSync };
