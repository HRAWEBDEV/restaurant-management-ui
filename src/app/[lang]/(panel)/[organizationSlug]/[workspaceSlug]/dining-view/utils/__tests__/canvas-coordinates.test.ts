import { describe, expect, test } from "vitest";

import {
  CANVAS_CELLS,
  cellPositionAfterDrag,
  cellsFromPx,
  clampCellPosition,
  centerCellPosition,
  pxFromCells,
  snapPx,
} from "../canvas-coordinates";

describe("cell/px conversion", () => {
  test("converts cells to pixels and back", () => {
    expect(pxFromCells(0)).toBe(0);
    expect(pxFromCells(3)).toBe(90);
    expect(cellsFromPx(90)).toBe(3);
  });

  test("rounds to the nearest cell", () => {
    expect(cellsFromPx(100)).toBe(3);
    expect(cellsFromPx(75)).toBe(3);
  });

  test("snaps arbitrary pixel offsets onto the grid", () => {
    expect(snapPx(100)).toBe(90);
    expect(snapPx(-45)).toBe(-30);
  });
});

describe("clampCellPosition", () => {
  test("keeps positions inside the canvas", () => {
    expect(
      clampCellPosition({ posX: -2, posY: -1 }, { widthCells: 2, heightCells: 2 })
    ).toEqual({ posX: 0, posY: 0 });

    expect(
      clampCellPosition(
        { posX: CANVAS_CELLS, posY: CANVAS_CELLS },
        { widthCells: 2, heightCells: 2 }
      )
    ).toEqual({ posX: CANVAS_CELLS - 2, posY: CANVAS_CELLS - 2 });
  });

  test("leaves interior positions untouched", () => {
    expect(
      clampCellPosition({ posX: 4, posY: 5 }, { widthCells: 3, heightCells: 2 })
    ).toEqual({ posX: 4, posY: 5 });
  });
});

describe("cellPositionAfterDrag", () => {
  test("adds the snapped drag delta as whole cells", () => {
    expect(
      cellPositionAfterDrag(
        { posX: 3, posY: 4 },
        { x: pxFromCells(2), y: pxFromCells(-1) },
        { widthCells: 2, heightCells: 2 }
      )
    ).toEqual({ posX: 5, posY: 3 });
  });

  test("clamps the result to the canvas", () => {
    expect(
      cellPositionAfterDrag(
        { posX: CANVAS_CELLS - 2, posY: 0 },
        { x: pxFromCells(4), y: 0 },
        { widthCells: 2, heightCells: 2 }
      )
    ).toEqual({ posX: CANVAS_CELLS - 2, posY: 0 });
  });
});

describe("centerCellPosition", () => {
  test("centers a table in the visible viewport, accounting for scroll", () => {
    // 300px wide viewport, table 60px (2 cells) wide → left cell 4
    // ((300 - 60) / 2 = 120px → 4 cells).
    expect(
      centerCellPosition(
        { width: 300, height: 300, scrollTop: 0, scrollLeft: 0 },
        { widthCells: 2, heightCells: 2 }
      )
    ).toEqual({ posX: 4, posY: 4 });
  });

  test("adds the scroll offsets and clamps", () => {
    expect(
      centerCellPosition(
        {
          width: 0,
          height: 0,
          scrollTop: pxFromCells(7),
          scrollLeft: pxFromCells(9),
        },
        { widthCells: 2, heightCells: 2 }
      )
    ).toEqual({ posX: 9, posY: 7 });
  });
});
