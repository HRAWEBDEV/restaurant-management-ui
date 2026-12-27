import { use, createContext, type RefObject } from "react";

import { OutOfContextError } from "@/utils/out-of-context";
import type { Dictionary } from "@/internalization/dictionaries/dining-view/dictionary";
import type { DiningFilters } from "../../utils/filter-tables";
import type { TableActionId } from "../../utils/table-actions";
import type { FloorSection } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-section-schema";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

type DiningViewContextProps = {
  dictionary: Dictionary;
  /** Active sections, in workspace order. */
  sections: FloorSection[];
  /** Active tables of the whole workspace. */
  tables: FloorTable[];
  isLoading: boolean;
  isError: boolean;
  onReload: () => void;
  /** The section whose map is shown; falls back to the first section. */
  selectedSectionId: string | null;
  onSelectSection: (sectionId: string) => void;
  /** Tables of the selected section already placed on the map. */
  canvasTables: FloorTable[];
  /** Unplaced tables: the section's own plus unassigned ones. */
  trayTables: FloorTable[];
  selectedTableIds: string[];
  onToggleTableSelection: (props: {
    tableId: string | null;
    range?: boolean;
  }) => void;
  /** `floor:table:update` granted — dragging and placing are allowed. */
  canArrange: boolean;
  /** Whether the floating end sidebar is shown. */
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  /**
   * The sidebar docked beside the map (open on a pointer-sized screen) —
   * the canvas pads its end edge by `SIDEBAR_DOCK_PX` while true. The
   * mobile sheet overlays instead of docking.
   */
  isSidebarDocked: boolean;
  /** Active map/tray filters and their update handlers. */
  filters: DiningFilters;
  onFiltersChange: (patch: Partial<DiningFilters>) => void;
  onResetFilters: () => void;
  onPlaceTable: (table: FloorTable) => void;
  /**
   * Commits a finished drag; `draggedDeltaPx` is dnd-kit's snapped
   * transform, converted to grid cells and clamped before persisting.
   */
  onDragEndTable: (
    table: FloorTable,
    draggedDeltaPx: { x: number; y: number }
  ) => void;
  onRemoveSelectedTables: () => void;
  /** Opens the clear confirmation; the actual reset runs on confirm. */
  onClearCanvas: () => void;
  /** True while a seating/state/merge operation is in flight. */
  isTableOpPending: boolean;
  /**
   * Runs a state-legal table action: seating and walking out open their
   * input dialogs, every other action reaches the engine immediately.
   */
  onRunTableAction: (actionId: TableActionId, table: FloorTable) => void;
  /** Merges the multi-selection — first selected table is the parent. */
  onMergeSelectedTables: () => void;
  /** The scrollable canvas viewport, for placement math and drag bounds. */
  canvasWrapperRef: RefObject<HTMLDivElement | null>;
  /** The grid surface itself, used as the drag restrict element. */
  canvasRef: RefObject<HTMLDivElement | null>;
};

const DiningViewContext = createContext<DiningViewContextProps | null>(null);

function useDiningViewContext() {
  const context = use(DiningViewContext);

  if (!context) {
    throw new OutOfContextError(
      "useDiningViewContext",
      "DiningViewProvider"
    );
  }

  return context;
}

export type { DiningViewContextProps };
export { DiningViewContext, useDiningViewContext };
