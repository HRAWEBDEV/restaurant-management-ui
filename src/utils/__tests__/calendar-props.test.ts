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

  test("returns empty props for gregory locales", () => {
    expect(getCalendarProps("en")).toEqual({});
  });

  test("returns a stable dateLib instance across calls", () => {
    expect(getCalendarProps("fa").dateLib).toBe(getCalendarProps("fa").dateLib);
  });
});
