/**
 * The engine stores no width/height on a floor table; its canvas footprint is
 * derived from `seatCount` instead — one grid cell per two seats, clamped to
 * a usable range. Two cells high keeps every table on the same "aisle" band.
 */
const SEATS_PER_CELL = 2;
const MIN_TABLE_CELLS_WIDE = 2;
const MAX_TABLE_CELLS_WIDE = 6;
const TABLE_CELLS_HIGH = 2;

type TableSizeCells = { widthCells: number; heightCells: number };

function getTableSizeCells(seatCount: number): TableSizeCells {
  const widthCells = Math.min(
    MAX_TABLE_CELLS_WIDE,
    Math.max(MIN_TABLE_CELLS_WIDE, Math.ceil(seatCount / SEATS_PER_CELL)),
  );

  return { widthCells, heightCells: TABLE_CELLS_HIGH };
}

export type { TableSizeCells };
export { getTableSizeCells };
