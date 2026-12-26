import { describe, expect, test } from "vitest";

import { findFreePosition, rectsOverlap } from "../placement";

describe("rectsOverlap", () => {
  test("detects overlapping cell rects", () => {
    expect(
      rectsOverlap(
        { posX: 0, posY: 0, widthCells: 2, heightCells: 2 },
        { posX: 1, posY: 1, widthCells: 2, heightCells: 2 }
      )
    ).toBe(true);
  });

  test("sharing only an edge is not an overlap", () => {
    expect(
      rectsOverlap(
        { posX: 0, posY: 0, widthCells: 2, heightCells: 2 },
        { posX: 2, posY: 2, widthCells: 2, heightCells: 2 }
      )
    ).toBe(false);
  });
});

describe("findFreePosition", () => {
  test("returns the center itself when it is free", () => {
    expect(
      findFreePosition(
        { posX: 4, posY: 4 },
        { widthCells: 2, heightCells: 2 },
        []
      )
    ).toEqual({ posX: 4, posY: 4 });
  });

  test("walks out to the nearest free ring cell", () => {
    // A 2×2 table at the center: every ring-1 candidate still overlaps, so
    // the search reaches ring 2.
    expect(
      findFreePosition(
        { posX: 4, posY: 4 },
        { widthCells: 2, heightCells: 2 },
        [{ posX: 4, posY: 4, widthCells: 2, heightCells: 2 }]
      )
    ).toEqual({ posX: 2, posY: 2 });
  });

  test("stops at the first free neighbour when only one cell is busy", () => {
    expect(
      findFreePosition(
        { posX: 4, posY: 4 },
        { widthCells: 2, heightCells: 2 },
        [{ posX: 4, posY: 4, widthCells: 1, heightCells: 1 }]
      )
    ).toEqual({ posX: 3, posY: 5 });
  });

  test("falls back to the (clamped) center when the canvas is full", () => {
    const full = [
      {
        posX: 0,
        posY: 0,
        widthCells: Number.POSITIVE_INFINITY,
        heightCells: Number.POSITIVE_INFINITY,
      } as never,
    ];

    expect(
      findFreePosition({ posX: 10, posY: 10 }, { widthCells: 2, heightCells: 2 }, full)
    ).toEqual({ posX: 10, posY: 10 });
  });
});
