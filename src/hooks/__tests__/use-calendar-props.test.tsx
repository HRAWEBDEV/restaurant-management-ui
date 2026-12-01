import { renderHook } from "@testing-library/react";
import { faIRJalali } from "@daypicker/persian";
import { expect, it } from "vitest";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import { useCalendarProps } from "../use-calendar-props";

it("returns the Persian calendar props when the active locale is fa", () => {
  const { result } = renderHook(() => useCalendarProps(), {
    wrapper: ({ children }) => (
      <LocaleProvider locale="fa">{children}</LocaleProvider>
    ),
  });

  expect(result.current.locale).toBe(faIRJalali);
  expect(result.current.dir).toBe("rtl");
  expect(result.current.numerals).toBe("arabext");
  expect(result.current.dateLib).toBeDefined();
});

it("returns empty props when the active locale is en", () => {
  const { result } = renderHook(() => useCalendarProps(), {
    wrapper: ({ children }) => (
      <LocaleProvider locale="en">{children}</LocaleProvider>
    ),
  });

  expect(result.current).toEqual({});
});

it("memoizes the props until the locale changes", () => {
  const { result, rerender } = renderHook(() => useCalendarProps(), {
    wrapper: ({ children }) => (
      <LocaleProvider locale="fa">{children}</LocaleProvider>
    ),
  });

  const before = result.current;
  rerender();

  expect(result.current).toBe(before);
});

it("throws when used outside of a LocaleProvider", () => {
  expect(() => renderHook(() => useCalendarProps())).toThrow();
});
