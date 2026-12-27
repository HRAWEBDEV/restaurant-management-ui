import { describe, expect, it } from "vitest";

import { FLOOR_TABLE_STATES } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

import diningViewEn from "@/internalization/dictionaries/dining-view/en.json";
import diningViewFa from "@/internalization/dictionaries/dining-view/fa.json";

import {
  TABLE_STATE_ENTRIES,
  getTableStateEntry,
  type TableState,
} from "../table-states";

describe("table state registry", () => {
  it("has an entry for every engine table state", () => {
    expect(Object.keys(TABLE_STATE_ENTRIES).sort()).toEqual(
      [...FLOOR_TABLE_STATES].sort()
    );
  });

  it("resolves entries with non-empty surface and strong classes", () => {
    for (const state of FLOOR_TABLE_STATES) {
      const entry = getTableStateEntry(state as TableState);

      expect(entry.surfaceClass).toMatch(/^bg-table-state-/);
      expect(entry.strongClass).toMatch(/-strong$/);
    }
  });

  it("gives every state a distinct surface color", () => {
    const surfaces = FLOOR_TABLE_STATES.map(
      (state) => TABLE_STATE_ENTRIES[state as TableState].surfaceClass
    );

    expect(new Set(surfaces).size).toBe(surfaces.length);
  });

  it("labels every state in both locales so cards and legend can read them", () => {
    for (const state of FLOOR_TABLE_STATES) {
      expect(diningViewFa.states).toHaveProperty(state);
      expect(typeof diningViewFa.states[state as TableState]).toBe("string");
      expect(diningViewEn.states).toHaveProperty(state);
      expect(typeof diningViewEn.states[state as TableState]).toBe("string");
    }
  });
});
