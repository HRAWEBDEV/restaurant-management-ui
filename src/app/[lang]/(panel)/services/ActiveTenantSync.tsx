"use client";

import { useLayoutEffect } from "react";

import { setActiveTenant } from "@/services/tenant-headers";

type ActiveTenantSyncProps = {
  organizationId: string | null;
  workspaceId: string | null;
};

// Mounted as a sibling BEFORE the panel children. useLayoutEffect runs during
// the layout phase — before every passive effect (React Query subscribes and
// fetches there) and before this sibling subtree's own effects, so the holder
// is always ahead of any mount-time request.
function ActiveTenantSync({
  organizationId,
  workspaceId,
}: ActiveTenantSyncProps) {
  useLayoutEffect(() => {
    setActiveTenant({ organizationId, workspaceId });
  }, [organizationId, workspaceId]);

  return null;
}

export type { ActiveTenantSyncProps };
export { ActiveTenantSync };
