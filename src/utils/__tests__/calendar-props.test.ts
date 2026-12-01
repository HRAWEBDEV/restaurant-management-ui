import { describe, expect, test } from "vitest";

import { getCalendarProps } from "../calendar-props";
import { faIRJalali } from "@daypicker/persian";

describe("getCalendarProps", () => {
  test("returns Persian calendar props for jalali locales", () => {
    const props = getCalendarProps("fa");

    expect(props.locale).toBe(faIRJalali);
    expect(props.dir).toBe("rtl");
    expect(props.numerals).toBe("arabext");
    expect(props.dateLib).toBeDefined();
  });

  test("formats the month dropdown with short localized months", () => {
    const props = getCalendarProps("fa");

    expect(props.formatters!.formatMonthDropdown!(new Date("2026-06-15"))).toBe(
      "خرد",
    );
  });

  test("formats weekdays with the Persian locale, not the dateLib default", () => {
    const props = getCalendarProps("fa");

    const saturday = new Date("2026-06-13T00:00:00");
    expect(props.dateLib!.format!(saturday, "cccccc")).toBe("ش");
  });

  test("marks Fridays as a destructive modifier", () => {
    const props = getCalendarProps("fa");

    expect(props.modifiers!.friday).toEqual({ dayOfWeek: [5] });
    expect(props.modifiersClassNames!.friday).toBe("text-destructive");
  });

  test("returns empty props for gregory locales", () => {
    expect(getCalendarProps("en")).toEqual({});
  });

  test("returns a stable dateLib instance across calls", () => {
    expect(getCalendarProps("fa").dateLib).toBe(getCalendarProps("fa").dateLib);
  });
});
