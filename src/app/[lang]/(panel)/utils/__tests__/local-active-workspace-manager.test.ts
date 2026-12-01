import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test } from "vitest";

import type { PanelOrganization } from "../../organizations/services/organization-service";
import type { PanelWorkspace } from "../../workspaces/services/workspace-service";
import {
  ACTIVE_ORGANIZATION_STORAGE_KEY,
  ACTIVE_WORKSPACE_STORAGE_KEY,
  getActiveOrganization,
  getActiveWorkspace,
  setActiveOrganization,
  setActiveWorkspace,
} from "../local-active-workspace-manager";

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

afterEach(() => {
  window.localStorage.clear();
});

describe("local active workspace manager", () => {
  test("returns null when no active organization is stored", () => {
    expect(getActiveOrganization()).toBeNull();
  });

  test("stores and returns the active organization", () => {
    setActiveOrganization(panelOrganization);

    expect(window.localStorage.getItem(ACTIVE_ORGANIZATION_STORAGE_KEY)).toBe(
      JSON.stringify(panelOrganization),
    );
    expect(getActiveOrganization()).toEqual(panelOrganization);
  });

  test("overwrites a previously stored active organization", () => {
    setActiveOrganization(panelOrganization);

    const updatedOrganization = {
      ...panelOrganization,
      name: "Updated Restaurant",
    };

    setActiveOrganization(updatedOrganization);

    expect(getActiveOrganization()).toEqual(updatedOrganization);
  });

  test("returns null when the stored organization is invalid", () => {
    window.localStorage.setItem(
      ACTIVE_ORGANIZATION_STORAGE_KEY,
      JSON.stringify({ slug: "restaurant" }),
    );

    expect(getActiveOrganization()).toBeNull();
  });

  test("returns null when the stored organization is not valid JSON", () => {
    window.localStorage.setItem(ACTIVE_ORGANIZATION_STORAGE_KEY, "{not-json");

    expect(getActiveOrganization()).toBeNull();
  });

  test("returns null when no active workspace is stored", () => {
    expect(getActiveWorkspace()).toBeNull();
  });

  test("stores and returns the active workspace", () => {
    setActiveWorkspace(panelWorkspace);

    expect(window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY)).toBe(
      JSON.stringify(panelWorkspace),
    );
    expect(getActiveWorkspace()).toEqual(panelWorkspace);
  });

  test("overwrites a previously stored active workspace", () => {
    setActiveWorkspace(panelWorkspace);

    const updatedWorkspace = { ...panelWorkspace, name: "Updated Branch" };

    setActiveWorkspace(updatedWorkspace);

    expect(getActiveWorkspace()).toEqual(updatedWorkspace);
  });

  test("returns null when the stored workspace is invalid", () => {
    window.localStorage.setItem(
      ACTIVE_WORKSPACE_STORAGE_KEY,
      JSON.stringify({ slug: "main-branch" }),
    );

    expect(getActiveWorkspace()).toBeNull();
  });

  test("returns null when the stored workspace is not valid JSON", () => {
    window.localStorage.setItem(ACTIVE_WORKSPACE_STORAGE_KEY, "{not-json");

    expect(getActiveWorkspace()).toBeNull();
  });
});
