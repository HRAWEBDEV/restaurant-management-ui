import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test } from "vitest";

import type { PanelOrganization, PanelOrganizationMember } from "../../organizations/services/organization-service";
import type { PanelWorkspace } from "../../workspaces/services/workspace-service";
import {
  ACTIVE_ORGANIZATION_STORAGE_KEY,
  ACTIVE_WORKSPACE_STORAGE_KEY,
  getActiveOrganization,
  getActiveWorkspace,
  pickDefaultActiveSelection,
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
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const panelOrganizationMember: PanelOrganizationMember = {
  id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
  organizationId: panelOrganization.id,
  userId: "user-1",
  role: "owner",
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: null,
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

describe("pickDefaultActiveSelection", () => {
  const otherOrganization: PanelOrganization = {
    ...panelOrganization,
    id: "1c25e893-62f8-5b1f-af1b-3b3f7c7f2f12",
    name: "Cafe",
    slug: "cafe",
  };

  const otherWorkspace: PanelWorkspace = {
    ...panelWorkspace,
    id: "9f4d2b5f-7c8e-5d3b-af2f-1e6c8b4d3f12",
    organizationId: otherOrganization.id,
    name: "Cafe Branch",
    slug: "cafe-branch",
  };

  const organizations = [panelOrganization, otherOrganization];
  const workspaces = [
    {
      workspace: panelWorkspace,
      organization: panelOrganization,
      member: panelOrganizationMember,
    },
    {
      workspace: otherWorkspace,
      organization: otherOrganization,
      member: panelOrganizationMember,
    },
  ];

  test("picks the first organization and its first workspace when nothing is stored", () => {
    expect(pickDefaultActiveSelection(organizations, workspaces)).toEqual({
      organization: panelOrganization,
      workspace: panelWorkspace,
    });
  });

  test("picks the stored organization and workspace when they still belong to the user", () => {
    setActiveOrganization(otherOrganization);
    setActiveWorkspace(otherWorkspace);

    expect(pickDefaultActiveSelection(organizations, workspaces)).toEqual({
      organization: otherOrganization,
      workspace: otherWorkspace,
    });
  });

  test("falls back to the first organization when the stored one is no longer available", () => {
    setActiveOrganization({
      ...panelOrganization,
      id: "2d36f9a4-73a9-6c2f-b02c-4c4f8d8f3f23",
      slug: "removed",
    });

    expect(pickDefaultActiveSelection(organizations, workspaces)).toEqual({
      organization: panelOrganization,
      workspace: panelWorkspace,
    });
  });

  test("falls back to the first workspace of the active organization when the stored one belongs to another organization", () => {
    setActiveOrganization(panelOrganization);
    setActiveWorkspace(otherWorkspace);

    expect(pickDefaultActiveSelection(organizations, workspaces)).toEqual({
      organization: panelOrganization,
      workspace: panelWorkspace,
    });
  });

  test("returns null when the user has no organizations", () => {
    expect(pickDefaultActiveSelection([], workspaces)).toBeNull();
  });

  test("returns null when the active organization has no workspaces", () => {
    setActiveOrganization(otherOrganization);

    expect(pickDefaultActiveSelection(organizations, [workspaces[0]])).toBeNull();
  });
});
