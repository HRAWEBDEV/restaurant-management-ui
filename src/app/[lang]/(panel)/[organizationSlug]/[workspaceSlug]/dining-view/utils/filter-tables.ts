import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

import type { TableState } from "./table-states";

/** The sidebar filters applied to the map and the tray. */
type DiningFilters = {
  /** States to show; an empty list means every state. */
  states: TableState[];
  /** Case-insensitive name query, Persian-normalized. */
  query: string;
  seatMin: number | null;
  seatMax: number | null;
  /** `false` hides tables merged into another table. */
  showMerged: boolean;
  /** `false` hides tables that are not placed on the map (the tray). */
  showUnplaced: boolean;
};

const DEFAULT_FILTERS: DiningFilters = {
  states: [],
  query: "",
  seatMin: null,
  seatMax: null,
  showMerged: true,
  showUnplaced: true,
};

/**
 * Folds Persian/Arabic character variants and zero-width joins so a query
 * typed with an Arabic keyboard still matches Persian table names.
 */
function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200f\u200e]/g, "");
}

/**
 * Pure map filter: every criterion is a conjunct, and each is skipped
 * when left at its "no opinion" default (empty states, blank query, null
 * bounds, both show-toggles on).
 */
function filterTables(tables: FloorTable[], filters: DiningFilters): FloorTable[] {
  const query = normalizeText(filters.query.trim());

  return tables.filter((table) => {
    if (filters.states.length > 0 && !filters.states.includes(table.state)) {
      return false;
    }

    if (query && !normalizeText(table.name).includes(query)) return false;

    if (filters.seatMin !== null && table.seatCount < filters.seatMin) {
      return false;
    }

    if (filters.seatMax !== null && table.seatCount > filters.seatMax) {
      return false;
    }

    if (!filters.showMerged && table.mergedIntoId !== null) return false;

    if (!filters.showUnplaced && table.posX === null && table.posY === null) {
      return false;
    }

    return true;
  });
}

/** Whether any filter deviates from its default — drives the map's empty-state copy. */
function hasActiveFilters(filters: DiningFilters): boolean {
  return (
    filters.states.length > 0 ||
    filters.query.trim() !== "" ||
    filters.seatMin !== null ||
    filters.seatMax !== null ||
    !filters.showMerged ||
    !filters.showUnplaced
  );
}

export { DEFAULT_FILTERS, filterTables, hasActiveFilters };
export type { DiningFilters };
