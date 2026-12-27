import type { LucideIcon } from "lucide-react";

import { FLOOR_TABLE_STATES } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

/** The engine's table state machine, re-exported for the view's consumers. */
type TableState = (typeof FLOOR_TABLE_STATES)[number];

/**
 * The visual identity of one table state. A single registry backs the
 * table cards, the state badge and the sidebar's help legend, so the
 * legend can never drift from the map and an icon slot is already wired
 * for when per-state icons are introduced.
 *
 * Class names must stay literal strings here — Tailwind derives the
 * `bg-table-state-*` utilities from this file. The colors themselves are
 * the `--table-state-*` tokens in `globals.css`.
 */
type TableStateEntry = {
  /** Soft surface color for the card background. */
  surfaceClass: string;
  /** Saturated color for the badge dot and the legend swatch. */
  strongClass: string;
  /** Optional state icon, rendered by the legend and badges once defined. */
  icon?: LucideIcon;
};

const TABLE_STATE_ENTRIES: Record<TableState, TableStateEntry> = {
  free: {
    surfaceClass: "bg-table-state-free",
    strongClass: "bg-table-state-free-strong",
    icon: undefined,
  },
  seated: {
    surfaceClass: "bg-table-state-seated",
    strongClass: "bg-table-state-seated-strong",
    icon: undefined,
  },
  ordered: {
    surfaceClass: "bg-table-state-ordered",
    strongClass: "bg-table-state-ordered-strong",
    icon: undefined,
  },
  bill_requested: {
    surfaceClass: "bg-table-state-bill-requested",
    strongClass: "bg-table-state-bill-requested-strong",
    icon: undefined,
  },
  dirty: {
    surfaceClass: "bg-table-state-dirty",
    strongClass: "bg-table-state-dirty-strong",
    icon: undefined,
  },
};

function getTableStateEntry(state: TableState): TableStateEntry {
  return TABLE_STATE_ENTRIES[state];
}

export { TABLE_STATE_ENTRIES, getTableStateEntry };
export type { TableState, TableStateEntry };
