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

  test("leaves locale-aware formatting to the Calendar component", () => {
    expect(getCalendarProps("fa").formatters).toBeUndefined();
  });

  test("marks Fridays as a destructive modifier", () => {
    const props = getCalendarProps("fa");

    expect(props.modifiers!.friday).toEqual({ dayOfWeek: [5] });
    expect(props.modifiersClassNames!.friday).toBe(
      "text-destructive bg-destructive/10",
    );
  });

  test("returns empty props for gregory locales", () => {
    expect(getCalendarProps("en")).toEqual({});
  });

  test("returns a stable dateLib instance across calls", () => {
    expect(getCalendarProps("fa").dateLib).toBe(getCalendarProps("fa").dateLib);
  });
});
