import { describe, expect, test } from "vitest";

import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

import { splitSectionTables } from "../tray-tables";

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const sectionAId = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const sectionBId = "3f2504e0-4f89-41d3-9a0c-0305e82c3302";

function makeTable(overrides: Partial<FloorTable>): FloorTable {
  return {
    id: "9f2504e0-4f89-41d3-9a0c-0305e82c3300",
    workspaceId,
    sectionId: sectionAId,
    name: "میز ۱",
    seatCount: 4,
    state: "free",
    posX: null,
    posY: null,
    mergedIntoId: null,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("splitSectionTables", () => {
  const tables = [
    makeTable({ id: "placed-a", name: "placed", posX: 2, posY: 3 }),
    makeTable({ id: "unplaced-a", name: "unplaced" }),
    makeTable({ id: "unassigned", name: "unassigned", sectionId: null }),
    makeTable({ id: "other-section", name: "other", sectionId: sectionBId }),
    makeTable({ id: "archived", name: "archived", isActive: false }),
    makeTable({ id: "placed-other", name: "placed other", sectionId: sectionBId, posX: 1, posY: 1 }),
  ];

  test("the canvas holds only the section's placed tables", () => {
    const { canvasTables } = splitSectionTables(tables, sectionAId);

    expect(canvasTables.map((table) => table.id)).toEqual(["placed-a"]);
  });

  test("the tray holds the section's unplaced tables plus unassigned ones", () => {
    const { trayTables } = splitSectionTables(tables, sectionAId);

    expect(trayTables.map((table) => table.id)).toEqual([
      "unplaced-a",
      "unassigned",
    ]);
  });

  test("excludes other sections' tables and archived rows everywhere", () => {
    const { canvasTables, trayTables } = splitSectionTables(tables, sectionBId);

    expect(canvasTables.map((table) => table.id)).toEqual(["placed-other"]);
    // B's unplaced table plus the section-less one (it shows in every tray).
    expect(trayTables.map((table) => table.id)).toEqual([
      "unassigned",
      "other-section",
    ]);
  });
});
