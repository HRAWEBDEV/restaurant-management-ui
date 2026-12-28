import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

import type { PanelOrganization } from "../../organizations/services/organization-service";

vi.mock("next/navigation", () => ({
  usePathname: () => "/fa",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

import { ActiveWorkspaceGate } from "../ActiveWorkspaceGate";
import {
  OrganizationContext,
  type OrganizationContextValue,
} from "../../organizations/services/organization-context";
import {
  WorkspaceContext,
  type WorkspaceContextValue,
} from "../../workspaces/services/workspace-context";

const panelOrganization: PanelOrganization = {
  id: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
  name: "Restaurant",
  slug: "restaurant",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const organizationContextValue: OrganizationContextValue = {
  organizations: [panelOrganization],
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

const workspaceContextValue: WorkspaceContextValue = {
  workspaces: [],
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

function renderGate(
  options: {
    organizationContextValue?: Partial<OrganizationContextValue>;
    workspaceContextValue?: Partial<WorkspaceContextValue>;
  } = {},
) {
  return render(
    <DictionaryProvider
      activity={activityFa}
      meta={metaFa}
      shared={sharedFa}
      settings={settingsFa}
      shortcuts={shortcutsFa}
    >
      <OrganizationContext.Provider
        value={{
          ...organizationContextValue,
          ...options.organizationContextValue,
        }}
      >
        <WorkspaceContext.Provider
          value={{ ...workspaceContextValue, ...options.workspaceContextValue }}
        >
          <ActiveWorkspaceGate>
            <div data-testid="gate-children">panel</div>
          </ActiveWorkspaceGate>
        </WorkspaceContext.Provider>
      </OrganizationContext.Provider>
    </DictionaryProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ActiveWorkspaceGate", () => {
  test("renders children while organizations are not loaded and shows no overlay", () => {
    renderGate({
      organizationContextValue: { organizations: null, isSuccess: false },
      workspaceContextValue: { workspaces: null, isSuccess: false },
    });

    expect(screen.getByTestId("gate-children")).toBeInTheDocument();
    expect(
      screen.queryByTestId("create-organization-modal"),
    ).not.toBeInTheDocument();
  });

  test("shows the create organization modal over the children when the user has no organizations", () => {
    renderGate({
      organizationContextValue: { organizations: [] },
      workspaceContextValue: { workspaces: [] },
    });

    expect(screen.getByTestId("create-organization-modal")).toBeInTheDocument();
    expect(screen.getByTestId("gate-children")).toBeInTheDocument();
  });

  test("renders children without the overlay when organizations exist", () => {
    renderGate();

    expect(screen.getByTestId("gate-children")).toBeInTheDocument();
    expect(
      screen.queryByTestId("create-organization-modal"),
    ).not.toBeInTheDocument();
  });
});
