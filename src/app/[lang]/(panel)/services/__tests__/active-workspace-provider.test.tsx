import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@/internalization/LocaleProvider";

import type { PanelOrganization } from "../../organizations/services/organization-service";
import type { PanelWorkspace } from "../../workspaces/services/workspace-service";

const { pathname, push, replace, refresh } = vi.hoisted(() => ({
  pathname: { current: "/fa" },
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
  useRouter: () => ({ push, replace, refresh }),
}));

import { useActiveWorkspace } from "../active-workspace-context";
import { ActiveWorkspaceProvider } from "../ActiveWorkspaceProvider";
import {
  ACTIVE_ORGANIZATION_STORAGE_KEY,
  ACTIVE_WORKSPACE_STORAGE_KEY,
} from "../../utils/local-active-workspace-manager";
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

const panelWorkspace: PanelWorkspace = {
  id: "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01",
  organizationId: panelOrganization.id,
  name: "Main Branch",
  slug: "main-branch",
  description: null,
  createdBy: null,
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

function ActiveWorkspaceProbe() {
  const { activeOrganization, activeWorkspace, switchToWorkspace } =
    useActiveWorkspace();

  return (
    <div>
      <span data-testid="active-organization">
        {activeOrganization?.slug ?? "no-organization"}
      </span>
      <span data-testid="active-workspace">
        {activeWorkspace?.slug ?? "no-workspace"}
      </span>
      <button
        type="button"
        data-testid="switch-workspace"
        onClick={() =>
          switchToWorkspace(panelOrganization.id, panelWorkspace.id)
        }
      >
        switch workspace
      </button>
      <button
        type="button"
        data-testid="switch-unknown-workspace"
        onClick={() => switchToWorkspace("unknown-org", "unknown-workspace")}
      >
        switch unknown workspace
      </button>
    </div>
  );
}

function renderWithProvider() {
  return render(
    <LocaleProvider locale="fa">
      <OrganizationContext.Provider value={organizationContextValue}>
        <WorkspaceContext.Provider value={workspaceContextValue}>
          <ActiveWorkspaceProvider>
            <ActiveWorkspaceProbe />
          </ActiveWorkspaceProvider>
        </WorkspaceContext.Provider>
      </OrganizationContext.Provider>
    </LocaleProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  pathname.current = "/fa";
  window.localStorage.clear();
});

describe("ActiveWorkspaceProvider", () => {
  test("derives no active organization or workspace when the path has no slugs", () => {
    renderWithProvider();

    expect(screen.getByTestId("active-organization").textContent).toBe(
      "no-organization",
    );
    expect(screen.getByTestId("active-workspace").textContent).toBe(
      "no-workspace",
    );
  });

  test("derives the active organization and workspace from the path slugs", () => {
    pathname.current = "/fa/restaurant/main-branch/orders";

    renderWithProvider();

    expect(screen.getByTestId("active-organization").textContent).toBe(
      "restaurant",
    );
    expect(screen.getByTestId("active-workspace").textContent).toBe(
      "main-branch",
    );
  });

  test("derives null when the path slugs do not match any organization or workspace", () => {
    pathname.current = "/fa/unknown/missing";

    renderWithProvider();

    expect(screen.getByTestId("active-organization").textContent).toBe(
      "no-organization",
    );
    expect(screen.getByTestId("active-workspace").textContent).toBe(
      "no-workspace",
    );
  });

  test("derives null when the workspace slug matches but belongs to another organization", () => {
    pathname.current = "/fa/restaurant/main-branch";

    const otherOrganization: PanelOrganization = {
      ...panelOrganization,
      id: "1c25e893-62f8-5b1f-af1b-3b3f7c7f2f12",
      name: "Cafe",
      slug: "cafe",
    };

    cleanup();
    render(
      <LocaleProvider locale="fa">
        <OrganizationContext.Provider
          value={{
            ...organizationContextValue,
            organizations: [panelOrganization, otherOrganization],
          }}
        >
          <WorkspaceContext.Provider
            value={{
              ...workspaceContextValue,
              workspaces: [
                {
                  ...workspaceContextValue.workspaces![0],
                  workspace: {
                    ...panelWorkspace,
                    organizationId: otherOrganization.id,
                  },
                },
              ],
            }}
          >
            <ActiveWorkspaceProvider>
              <ActiveWorkspaceProbe />
            </ActiveWorkspaceProvider>
          </WorkspaceContext.Provider>
        </OrganizationContext.Provider>
      </LocaleProvider>,
    );

    expect(screen.getByTestId("active-organization").textContent).toBe(
      "restaurant",
    );
    expect(screen.getByTestId("active-workspace").textContent).toBe(
      "no-workspace",
    );
  });

  test("switchToWorkspace navigates to the workspace path and stores the selection", () => {
    pathname.current = "/fa/restaurant/main-branch";

    renderWithProvider();

    fireEvent.click(screen.getByTestId("switch-workspace"));

    expect(push).toHaveBeenCalledWith("/fa/restaurant/main-branch");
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

  test("switchToWorkspace does nothing for unknown ids", () => {
    pathname.current = "/fa/restaurant/main-branch";

    renderWithProvider();

    fireEvent.click(screen.getByTestId("switch-unknown-workspace"));

    expect(push).not.toHaveBeenCalled();
    expect(
      window.localStorage.getItem(ACTIVE_ORGANIZATION_STORAGE_KEY),
    ).toBeNull();
    expect(
      window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY),
    ).toBeNull();
  });

  test("derives null when organizations or workspaces are not loaded yet", () => {
    pathname.current = "/fa/restaurant/main-branch";

    cleanup();
    render(
      <LocaleProvider locale="fa">
        <OrganizationContext.Provider
          value={{ ...organizationContextValue, organizations: null }}
        >
          <WorkspaceContext.Provider
            value={{ ...workspaceContextValue, workspaces: null }}
          >
            <ActiveWorkspaceProvider>
              <ActiveWorkspaceProbe />
            </ActiveWorkspaceProvider>
          </WorkspaceContext.Provider>
        </OrganizationContext.Provider>
      </LocaleProvider>,
    );

    expect(screen.getByTestId("active-organization").textContent).toBe(
      "no-organization",
    );
    expect(screen.getByTestId("active-workspace").textContent).toBe(
      "no-workspace",
    );
  });

  test("useActiveWorkspace throws outside of ActiveWorkspaceProvider", () => {
    expect(() => render(<ActiveWorkspaceProbe />)).toThrow(
      "outside of its provider",
    );
  });
});
