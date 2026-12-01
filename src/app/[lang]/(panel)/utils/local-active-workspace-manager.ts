import { z } from "zod";

import { organizationSchema } from "../organizations/services/organization-service";
import {
  workspaceSchema,
  type GetWorkspacesResponse,
} from "../workspaces/services/workspace-service";

const ACTIVE_ORGANIZATION_STORAGE_KEY = "activeOrganization";
const ACTIVE_WORKSPACE_STORAGE_KEY = "activeWorkspace";

type PanelOrganization = z.infer<typeof organizationSchema>;
type PanelWorkspace = z.infer<typeof workspaceSchema>;
type WorkspaceListItem = GetWorkspacesResponse["workspaces"][number];

type ActiveWorkspaceSelection = {
  organization: PanelOrganization;
  workspace: PanelWorkspace;
};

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

function pickDefaultActiveSelection(
  organizations: PanelOrganization[],
  workspaces: WorkspaceListItem[],
): ActiveWorkspaceSelection | null {
  const storedOrganization = getActiveOrganization();

  const organization =
    storedOrganization &&
    organizations.some(
      (candidate) => candidate.id === storedOrganization.id,
    )
      ? storedOrganization
      : organizations[0];

  if (!organization) return null;

  const organizationWorkspaces = workspaces.filter(
    (item) => item.workspace.organizationId === organization.id,
  );

  const storedWorkspace = getActiveWorkspace();

  const workspace =
    storedWorkspace &&
    storedWorkspace.organizationId === organization.id &&
    organizationWorkspaces.some(
      (item) => item.workspace.id === storedWorkspace.id,
    )
      ? storedWorkspace
      : organizationWorkspaces[0]?.workspace;

  if (!workspace) return null;

  return { organization, workspace };
}

export {
  ACTIVE_ORGANIZATION_STORAGE_KEY,
  ACTIVE_WORKSPACE_STORAGE_KEY,
  getActiveOrganization,
  getActiveWorkspace,
  pickDefaultActiveSelection,
  setActiveOrganization,
  setActiveWorkspace,
};
