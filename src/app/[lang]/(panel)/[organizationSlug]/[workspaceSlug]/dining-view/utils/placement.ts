import {
  CANVAS_CELLS,
  clampCellPosition,
  type CellPosition,
  type CellSize,
} from "./canvas-coordinates";

type CellRect = CellPosition & CellSize;

/** Axis-aligned overlap of two cell rects (sharing an edge does not count). */
function rectsOverlap(a: CellRect, b: CellRect): boolean {
  return (
    a.posX < b.posX + b.widthCells &&
    b.posX < a.posX + a.widthCells &&
    a.posY < b.posY + b.heightCells &&
    b.posY < a.posY + a.heightCells
  );
}

/**
 * The nearest free cell position to `center` (ring search by Chebyshev
 * distance) given the already-placed tables' rects, so click-to-place never
 * stacks a table invisibly on top of another one. Falls back to `center`
 * itself when the whole canvas is occupied — stacking is then unavoidable.
 */
function findFreePosition(
  center: CellPosition,
  size: CellSize,
  occupiedRects: CellRect[]
): CellPosition {
  const isFree = (position: CellPosition) =>
    !occupiedRects.some((rect) =>
      rectsOverlap({ ...position, ...size }, rect)
    );

  const start = clampCellPosition(center, size);

  if (isFree(start)) return start;

  const seen = new Set<string>([`${start.posX},${start.posY}`]);

  for (let radius = 1; radius <= CANVAS_CELLS; radius++) {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        // Ring positions only: everything closer was tried earlier.
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;

        const candidate = clampCellPosition(
          { posX: start.posX + dx, posY: start.posY + dy },
          size
        );
        const key = `${candidate.posX},${candidate.posY}`;

        if (seen.has(key)) continue;

        seen.add(key);

        if (isFree(candidate)) return candidate;
      }
    }
  }

  return start;
}

export type { CellRect };
export { findFreePosition, rectsOverlap };
