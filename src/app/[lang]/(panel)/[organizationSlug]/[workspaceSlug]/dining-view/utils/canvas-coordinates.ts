/**
 * Canvas geometry for the dining view.
 *
 * The engine stores a table's floor position as `posX` / `posY` integers.
 * The convention on top of the engine (documented here on purpose): the
 * values are **grid cells**, not pixels — columns from the canvas start for
 * `posX`, rows from the top for `posY`. Cells survive a future change of
 * `GRID_CELL_PX` without migrating stored data, and the canvas itself is
 * rendered `direction: ltr` because cell coordinates are physical.
 */
const GRID_CELL_PX = 30;
const CANVAS_CELLS = 64;

/**
 * Scroll-end padding applied to the canvas while the floating sidebar is
 * docked, so placed tables never live permanently behind it: the map
 * keeps a scrollable strip the sidebar's width + offset, and click-to-place
 * centers within the padded viewport. Mirrors the sidebar's `w-72` +
 * `end-2` classes (18.5rem = 296px) — keep the two in sync.
 */
const SIDEBAR_DOCK_PX = 296;

type CellPosition = { posX: number; posY: number };

type CellSize = { widthCells: number; heightCells: number };

function pxFromCells(cells: number): number {
  return cells * GRID_CELL_PX;
}

function cellsFromPx(px: number): number {
  return Math.round(px / GRID_CELL_PX);
}

/** Snaps an arbitrary pixel offset onto the grid. */
function snapPx(px: number): number {
  return pxFromCells(cellsFromPx(px));
}

/**
 * Keeps a table's top-left cell inside the canvas given its cell size.
 */
function clampCellPosition(
  position: CellPosition,
  size: CellSize,
): CellPosition {
  const maxPosX = Math.max(0, CANVAS_CELLS - size.widthCells);
  const maxPosY = Math.max(0, CANVAS_CELLS - size.heightCells);

  return {
    posX: Math.min(maxPosX, Math.max(0, position.posX)),
    posY: Math.min(maxPosY, Math.max(0, position.posY)),
  };
}

/**
 * Converts a drag delta (already snapped to the grid by dnd-kit, in pixels)
 * plus the table's current cell position into the next clamped position.
 */
function cellPositionAfterDrag(
  current: CellPosition,
  draggedDeltaPx: { x: number; y: number },
  size: CellSize,
): CellPosition {
  return clampCellPosition(
    {
      posX: current.posX + cellsFromPx(draggedDeltaPx.x),
      posY: current.posY + cellsFromPx(draggedDeltaPx.y),
    },
    size,
  );
}

type Viewport = {
  width: number;
  height: number;
  scrollTop: number;
  scrollLeft: number;
};

/**
 * The cell position for a table dropped into the middle of the visible
 * viewport (the tray's click-to-place behavior), minus half the table's own
 * size so it lands centered.
 */
function centerCellPosition(viewport: Viewport, size: CellSize): CellPosition {
  const centerPx = {
    x: viewport.scrollLeft + Math.max(0, (viewport.width - pxFromCells(size.widthCells)) / 2),
    y: viewport.scrollTop + Math.max(0, (viewport.height - pxFromCells(size.heightCells)) / 2),
  };

  return clampCellPosition(
    {
      posX: cellsFromPx(centerPx.x),
      posY: cellsFromPx(centerPx.y),
    },
    size,
  );
}

export type { CellPosition, CellSize, Viewport };
export {
  CANVAS_CELLS,
  GRID_CELL_PX,
  SIDEBAR_DOCK_PX,
  centerCellPosition,
  cellPositionAfterDrag,
  clampCellPosition,
  cellsFromPx,
  pxFromCells,
  snapPx,
};
