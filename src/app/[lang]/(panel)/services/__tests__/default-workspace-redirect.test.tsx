import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import type { PanelOrganization } from "../../organizations/services/organization-service";
import type { PanelWorkspace } from "../../workspaces/services/workspace-service";

const { push, replace, refresh } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, refresh }),
}));

import {
  OrganizationContext,
  type OrganizationContextValue,
} from "../../organizations/services/organization-context";
import {
  WorkspaceContext,
  type WorkspaceContextValue,
} from "../../workspaces/services/workspace-context";
import { DefaultWorkspaceRedirect } from "../DefaultWorkspaceRedirect";
import {
  ACTIVE_ORGANIZATION_STORAGE_KEY,
  ACTIVE_WORKSPACE_STORAGE_KEY,
} from "../../utils/local-active-workspace-manager";

const panelOrganization: PanelOrganization = {
  id: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
  name: "Restaurant",
  slug: "restaurant",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const panelWorkspace: PanelWorkspace = {
  id: "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01",
  organizationId: panelOrganization.id,
  name: "Main Branch",
  slug: "main-branch",
  description: null,
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const organizationContextValue: OrganizationContextValue = {
  organizations: [panelOrganization],
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

const workspaceContextValue: WorkspaceContextValue = {
  workspaces: [
    {
      workspace: panelWorkspace,
      organization: panelOrganization,
      member: {
        id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
        organizationId: panelOrganization.id,
        userId: "user-1",
        role: "owner",
        joinedAt: "2026-01-01T00:00:00.000Z",
        addedBy: null,
      },
    },
  ],
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

function renderRedirect(
  overrides: {
    organizationContextValue?: Partial<OrganizationContextValue>;
    workspaceContextValue?: Partial<WorkspaceContextValue>;
  } = {},
) {
  return render(
    <LocaleProvider locale="fa">
      <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
        <OrganizationContext.Provider
          value={{ ...organizationContextValue, ...overrides.organizationContextValue }}
        >
          <WorkspaceContext.Provider
            value={{ ...workspaceContextValue, ...overrides.workspaceContextValue }}
          >
            <DefaultWorkspaceRedirect />
          </WorkspaceContext.Provider>
        </OrganizationContext.Provider>
      </DictionaryProvider>
    </LocaleProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.localStorage.clear();
});

describe("DefaultWorkspaceRedirect", () => {
  test("redirects to the first organization and workspace and stores the selection", () => {
    renderRedirect();

    expect(replace).toHaveBeenCalledWith("/fa/restaurant/main-branch");
    expect(
      JSON.parse(
        window.localStorage.getItem(ACTIVE_ORGANIZATION_STORAGE_KEY) ?? "",
      ),
    ).toEqual(panelOrganization);
    expect(
      JSON.parse(
        window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY) ?? "",
      ),
    ).toEqual(panelWorkspace);
  });

  test("redirects to the selection stored in localStorage when it is still valid", () => {
    const storedOrganization = {
      ...panelOrganization,
      id: "1c25e893-62f8-5b1f-af1b-3b3f7c7f2f12",
      name: "Cafe",
      slug: "cafe",
    };
    const storedWorkspace = {
      ...panelWorkspace,
      id: "9f4d2b5f-7c8e-5d3b-af2f-1e6c8b4d3f12",
      organizationId: storedOrganization.id,
      name: "Cafe Branch",
      slug: "cafe-branch",
    };

    window.localStorage.setItem(
      ACTIVE_ORGANIZATION_STORAGE_KEY,
      JSON.stringify(storedOrganization),
    );
    window.localStorage.setItem(
      ACTIVE_WORKSPACE_STORAGE_KEY,
      JSON.stringify(storedWorkspace),
    );

    renderRedirect({
      organizationContextValue: {
        organizations: [panelOrganization, storedOrganization],
      },
      workspaceContextValue: {
        workspaces: [
          {
            workspace: panelWorkspace,
            organization: panelOrganization,
            member: workspaceContextValue.workspaces![0].member,
          },
          {
            workspace: storedWorkspace,
            organization: storedOrganization,
            member: workspaceContextValue.workspaces![0].member,
          },
        ],
      },
    });

    expect(replace).toHaveBeenCalledWith("/fa/cafe/cafe-branch");
  });

  test("does not redirect while organizations or workspaces are not loaded", () => {
    renderRedirect({
      organizationContextValue: { organizations: null },
      workspaceContextValue: { workspaces: null },
    });

    expect(replace).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(ACTIVE_ORGANIZATION_STORAGE_KEY)).toBeNull();
  });

  test("does not redirect when the user has no organizations", () => {
    renderRedirect({
      organizationContextValue: { organizations: [] },
      workspaceContextValue: { workspaces: [] },
    });

    expect(replace).not.toHaveBeenCalled();
  });
});
