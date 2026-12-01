import { renderHook } from "@testing-library/react";
import { faIR } from "date-fns-jalali/locale";
import { enUS } from "date-fns/locale";
import { expect, it } from "vitest";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import { useDateFns } from "../use-date-fns";

it("returns the jalali date-fns object when the active locale is fa", () => {
  const { result } = renderHook(() => useDateFns(), {
    wrapper: ({ children }) => (
      <LocaleProvider locale="fa">{children}</LocaleProvider>
    ),
  });

  expect(result.current.locale).toBe(faIR);
  expect(typeof result.current.formatDistance).toBe("function");
});

it("returns the gregorian date-fns object when the active locale is en", () => {
  const { result } = renderHook(() => useDateFns(), {
    wrapper: ({ children }) => (
      <LocaleProvider locale="en">{children}</LocaleProvider>
    ),
  });

  expect(result.current.locale).toBe(enUS);
  expect(typeof result.current.formatDistance).toBe("function");
});

it("throws when used outside of a LocaleProvider", () => {
  expect(() => renderHook(() => useDateFns())).toThrow();
});
