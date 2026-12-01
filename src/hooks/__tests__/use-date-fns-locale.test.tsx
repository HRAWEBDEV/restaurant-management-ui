import { renderHook } from "@testing-library/react";
import { faIR } from "date-fns-jalali/locale";
import { enUS } from "date-fns/locale";
import { expect, it } from "vitest";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import { useDateFnsLocale } from "../use-date-fns-locale";

it("returns the jalali faIR locale when the active locale is fa", () => {
  const { result } = renderHook(() => useDateFnsLocale(), {
    wrapper: ({ children }) => (
      <LocaleProvider locale="fa">{children}</LocaleProvider>
    ),
  });

  expect(result.current).toBe(faIR);
});

it("returns enUS when the active locale is en", () => {
  const { result } = renderHook(() => useDateFnsLocale(), {
    wrapper: ({ children }) => (
      <LocaleProvider locale="en">{children}</LocaleProvider>
    ),
  });

  expect(result.current).toBe(enUS);
});

it("throws when used outside of a LocaleProvider", () => {
  expect(() => renderHook(() => useDateFnsLocale())).toThrow();
});
