import { describe, expect, it } from "vitest";

import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

import {
  DEFAULT_FILTERS,
  filterTables,
  hasActiveFilters,
  type DiningFilters,
} from "../filter-tables";

function buildTable(overrides: Partial<FloorTable> = {}): FloorTable {
  return {
    id: "c2328dd0-1e6c-4f8e-9d43-2b3e6c4b7a10",
    workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    sectionId: null,
    name: "میز ۱۰۱",
    seatCount: 4,
    state: "free",
    posX: null,
    posY: null,
    mergedIntoId: null,
    isActive: true,
    createdAt: "2026-01-03T00:00:00.000Z",
    updatedAt: "2026-01-03T00:00:00.000Z",
    ...overrides,
  };
}

const tables: FloorTable[] = [
  buildTable({ id: "a", name: "میز آزاد", state: "free", posX: 1, posY: 1 }),
  buildTable({
    id: "b",
    name: "Table Seated",
    state: "seated",
    seatCount: 6,
    posX: 2,
    posY: 2,
  }),
  buildTable({
    id: "c",
    name: "میز ادغام",
    state: "dirty",
    posX: 3,
    posY: 3,
    mergedIntoId: "parent-id",
  }),
  buildTable({ id: "d", name: "میز ردیف", state: "free", posX: null, posY: null }),
];

function filtersWith(overrides: Partial<DiningFilters>): DiningFilters {
  return { ...DEFAULT_FILTERS, ...overrides };
}

describe("filterTables", () => {
  it("keeps everything at the defaults", () => {
    expect(filterTables(tables, DEFAULT_FILTERS)).toHaveLength(4);
  });

  it("filters by state when any are selected", () => {
    const result = filterTables(tables, filtersWith({ states: ["free"] }));

    expect(result.map((table) => table.id)).toEqual(["a", "d"]);
  });

  it("matches the name query case-insensitively", () => {
    const result = filterTables(tables, filtersWith({ query: "table seated" }));

    expect(result.map((table) => table.id)).toEqual(["b"]);
  });

  it("folds Arabic character variants and zero-width joins in the query", () => {
    // The same name typed with Arabic ي and an inserted RLM still matches.
    const result = filterTables(
      tables,
      filtersWith({ query: "میز آزاد".replace("ی", "ي").replace("ا", "ا\u200f") })
    );

    expect(result.map((table) => table.id)).toEqual(["a"]);
  });

  it("bounds the seat count", () => {
    const minOnly = filterTables(tables, filtersWith({ seatMin: 5 }));
    const maxOnly = filterTables(tables, filtersWith({ seatMax: 4 }));
    const both = filterTables(tables, filtersWith({ seatMin: 4, seatMax: 4 }));

    expect(minOnly.map((table) => table.id)).toEqual(["b"]);
    expect(maxOnly.map((table) => table.id)).toEqual(["a", "c", "d"]);
    expect(both.map((table) => table.id)).toEqual(["a", "c", "d"]);
  });

  it("hides merged children when the merged toggle is off", () => {
    const result = filterTables(tables, filtersWith({ showMerged: false }));

    expect(result.map((table) => table.id)).toEqual(["a", "b", "d"]);
  });

  it("hides unplaced tables when the unplaced toggle is off", () => {
    const result = filterTables(tables, filtersWith({ showUnplaced: false }));

    expect(result.map((table) => table.id)).toEqual(["a", "b", "c"]);
  });

  it("applies every active criterion together", () => {
    const result = filterTables(
      tables,
      filtersWith({ states: ["free"], seatMax: 4, showUnplaced: false })
    );

    expect(result.map((table) => table.id)).toEqual(["a"]);
  });
});

describe("hasActiveFilters", () => {
  it("is false at the defaults", () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
  });

  it("detects each deviation from the defaults", () => {
    expect(hasActiveFilters(filtersWith({ states: ["dirty"] }))).toBe(true);
    expect(hasActiveFilters(filtersWith({ query: "میز" }))).toBe(true);
    expect(hasActiveFilters(filtersWith({ seatMin: 1 }))).toBe(true);
    expect(hasActiveFilters(filtersWith({ seatMax: 10 }))).toBe(true);
    expect(hasActiveFilters(filtersWith({ showMerged: false }))).toBe(true);
    expect(hasActiveFilters(filtersWith({ showUnplaced: false }))).toBe(true);
  });
});
