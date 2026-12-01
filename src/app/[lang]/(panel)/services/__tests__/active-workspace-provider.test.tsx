import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import type { PanelOrganization } from "../../organizations/services/organization-service";
import type { PanelWorkspace } from "../../workspaces/services/workspace-service";

import { useActiveWorkspace } from "../active-workspace-context";
import { ActiveWorkspaceProvider } from "../ActiveWorkspaceProvider";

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

function ActiveWorkspaceProbe() {
  const {
    activeOrganization,
    activeWorkspace,
    setActiveOrganization,
    setActiveWorkspace,
  } = useActiveWorkspace();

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
        data-testid="set-organization"
        onClick={() => setActiveOrganization(panelOrganization)}
      >
        set organization
      </button>
      <button
        type="button"
        data-testid="set-workspace"
        onClick={() => setActiveWorkspace(panelWorkspace)}
      >
        set workspace
      </button>
    </div>
  );
}

function renderWithProvider() {
  return render(
    <ActiveWorkspaceProvider>
      <ActiveWorkspaceProbe />
    </ActiveWorkspaceProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ActiveWorkspaceProvider", () => {
  test("starts with no active organization and no active workspace", () => {
    renderWithProvider();

    expect(screen.getByTestId("active-organization").textContent).toBe(
      "no-organization",
    );
    expect(screen.getByTestId("active-workspace").textContent).toBe(
      "no-workspace",
    );
  });

  test("exposes the active organization and workspace after they are set", () => {
    renderWithProvider();

    fireEvent.click(screen.getByTestId("set-organization"));
    fireEvent.click(screen.getByTestId("set-workspace"));

    expect(screen.getByTestId("active-organization").textContent).toBe(
      "restaurant",
    );
    expect(screen.getByTestId("active-workspace").textContent).toBe(
      "main-branch",
    );
  });

  test("useActiveWorkspace throws outside of ActiveWorkspaceProvider", () => {
    expect(() => render(<ActiveWorkspaceProbe />)).toThrow(
      "outside of its provider",
    );
  });
});
