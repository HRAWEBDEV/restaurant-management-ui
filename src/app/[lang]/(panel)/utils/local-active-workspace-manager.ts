import { z } from "zod";

import { organizationSchema } from "../organizations/services/organization-service";
import { workspaceSchema } from "../workspaces/services/workspace-service";

const ACTIVE_ORGANIZATION_STORAGE_KEY = "activeOrganization";
const ACTIVE_WORKSPACE_STORAGE_KEY = "activeWorkspace";

type PanelOrganization = z.infer<typeof organizationSchema>;
type PanelWorkspace = z.infer<typeof workspaceSchema>;

function readStoredValue<T>(key: string, schema: z.ZodType<T>): T | null {
  if (typeof window === "undefined") return null;

  const raw = window.localStorage.getItem(key);

  if (!raw) return null;

  try {
    const result = schema.safeParse(JSON.parse(raw));

    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function writeStoredValue<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(key, JSON.stringify(value));
}

function getActiveOrganization(): PanelOrganization | null {
  return readStoredValue(ACTIVE_ORGANIZATION_STORAGE_KEY, organizationSchema);
}

function setActiveOrganization(organization: PanelOrganization): void {
  writeStoredValue(ACTIVE_ORGANIZATION_STORAGE_KEY, organization);
}

function getActiveWorkspace(): PanelWorkspace | null {
  return readStoredValue(ACTIVE_WORKSPACE_STORAGE_KEY, workspaceSchema);
}

function setActiveWorkspace(workspace: PanelWorkspace): void {
  writeStoredValue(ACTIVE_WORKSPACE_STORAGE_KEY, workspace);
}

export {
  ACTIVE_ORGANIZATION_STORAGE_KEY,
  ACTIVE_WORKSPACE_STORAGE_KEY,
  getActiveOrganization,
  getActiveWorkspace,
  setActiveOrganization,
  setActiveWorkspace,
};
