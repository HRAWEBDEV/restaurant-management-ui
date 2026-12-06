type ActiveTenant = {
  organizationId: string | null;
  workspaceId: string | null;
};

const ORGANIZATION_ID_HEADER = "x-organization-id";
const WORKSPACE_ID_HEADER = "x-workspace-id";

let activeTenant: ActiveTenant = {
  organizationId: null,
  workspaceId: null,
};

function setActiveTenant(tenant: ActiveTenant): void {
  activeTenant = tenant;
}

function getActiveTenant(): ActiveTenant {
  return activeTenant;
}

function resetActiveTenant(): void {
  activeTenant = { organizationId: null, workspaceId: null };
}

export {
  ORGANIZATION_ID_HEADER,
  WORKSPACE_ID_HEADER,
  setActiveTenant,
  getActiveTenant,
  resetActiveTenant,
};
export type { ActiveTenant };
