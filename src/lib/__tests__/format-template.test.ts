import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";

import { formatTemplate } from "../format-template";

describe("formatTemplate", () => {
  it("replaces every `{key}` placeholder with its value", () => {
    expect(
      formatTemplate("{from} تا {to} از {total} آیتم", {
        from: "1",
        to: "2",
        total: "50",
      })
    ).toBe("1 تا 2 از 50 آیتم");
  });

  it("leaves templates without placeholders untouched", () => {
    expect(formatTemplate("بدون متغیر", { unused: "x" })).toBe("بدون متغیر");
  });

  it("replaces repeated placeholders", () => {
    expect(formatTemplate("{count}/{count}", { count: "3" })).toBe("3/3");
  });
});
