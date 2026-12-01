import { faIR } from "date-fns-jalali/locale";
import { enUS } from "date-fns/locale";
import { describe, expect, it } from "vitest";

import { getDateFnsLocale } from "../date-fns-locale";

describe("getDateFnsLocale", () => {
  it("returns the jalali faIR locale for fa", () => {
    expect(getDateFnsLocale("fa")).toBe(faIR);
  });

  it("returns enUS for en", () => {
    expect(getDateFnsLocale("en")).toBe(enUS);
  });
});
