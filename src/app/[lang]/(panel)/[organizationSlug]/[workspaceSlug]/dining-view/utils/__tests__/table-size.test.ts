import { describe, expect, test } from "vitest";

import { getTableSizeCells } from "../table-size";

describe("getTableSizeCells", () => {
  test("clamps small seat counts to the two-cell minimum", () => {
    expect(getTableSizeCells(1)).toEqual({ widthCells: 2, heightCells: 2 });
    expect(getTableSizeCells(2)).toEqual({ widthCells: 2, heightCells: 2 });
  });

  test("gives one cell per two seats", () => {
    expect(getTableSizeCells(4)).toEqual({ widthCells: 2, heightCells: 2 });
    expect(getTableSizeCells(5)).toEqual({ widthCells: 3, heightCells: 2 });
    expect(getTableSizeCells(8)).toEqual({ widthCells: 4, heightCells: 2 });
  });

  test("caps wide tables at six cells", () => {
    expect(getTableSizeCells(12)).toEqual({ widthCells: 6, heightCells: 2 });
    expect(getTableSizeCells(30)).toEqual({ widthCells: 6, heightCells: 2 });
  });
});
