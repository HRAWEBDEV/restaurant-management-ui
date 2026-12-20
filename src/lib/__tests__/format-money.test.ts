import { describe, expect, it } from "vitest";

import {
  formatMinorUnits,
  minorUnitsToInputString,
  parseMinorUnits,
} from "../format-money";

describe("formatMinorUnits", () => {
  it("scales the minor-unit amount by the workspace exponent", () => {
    expect(formatMinorUnits(1250, "USD", 2, "en-US")).toBe("$12.50");
    expect(formatMinorUnits(0, "USD", 2, "en-US")).toBe("$0.00");
    expect(formatMinorUnits(1250, "EUR", 2, "de-DE")).toBe("12,50 €");
  });

  it("supports zero-decimal currencies", () => {
    expect(formatMinorUnits(1250, "IRR", 0, "fa-IR")).toContain("۱٬۲۵۰");
  });
});

describe("minorUnitsToInputString", () => {
  it("returns the plain major-unit decimal for input fields", () => {
    expect(minorUnitsToInputString(1250, 2)).toBe("12.50");
    expect(minorUnitsToInputString(1250, 0)).toBe("1250");
    expect(minorUnitsToInputString(0, 2)).toBe("0.00");
  });
});

describe("parseMinorUnits", () => {
  it("parses a major-unit amount into integer minor units", () => {
    expect(parseMinorUnits("12.50", 2)).toBe(1250);
    expect(parseMinorUnits("12.5", 2)).toBe(1250);
    expect(parseMinorUnits("1250", 0)).toBe(1250);
    expect(parseMinorUnits("0", 2)).toBe(0);
    expect(parseMinorUnits("  12.50  ", 2)).toBe(1250);
  });

  it("normalizes alternative decimal separators", () => {
    expect(parseMinorUnits("12,50", 2)).toBe(1250);
    expect(parseMinorUnits("12٫50", 2)).toBe(1250);
  });

  it("rounds past the workspace exponent instead of corrupting cents", () => {
    expect(parseMinorUnits("12.509", 2)).toBe(1251);
    expect(parseMinorUnits("12.504", 2)).toBe(1250);
  });

  it("rejects signed, empty, and non-numeric input", () => {
    expect(parseMinorUnits("", 2)).toBeNull();
    expect(parseMinorUnits("-12.50", 2)).toBeNull();
    expect(parseMinorUnits("+12.50", 2)).toBeNull();
    expect(parseMinorUnits("12.5.0", 2)).toBeNull();
    expect(parseMinorUnits("abc", 2)).toBeNull();
  });
});
