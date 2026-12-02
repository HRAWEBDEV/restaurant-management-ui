import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import {
  LocaleContext,
  type LocaleContextValue,
} from "@/internalization/locale-context";
import { localeNames } from "@/internalization/localications";
import fa from "@/internalization/dictionaries/shared/fa.json";

import { HeaderTools } from "../HeaderTools";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/fa",
}));

const labels = fa.header.tools;

afterEach(() => {
  cleanup();
});

test("renders the locale and theme controller triggers", () => {
  const localeContextValue: LocaleContextValue = {
    locale: "fa",
    ...localeNames.fa,
    userLocaleTimeZone: "UTC",
  };
  const { container, unmount } = render(
    <LocaleContext.Provider value={localeContextValue}>
      <HeaderTools
        labels={{ locale: labels.locale, theme: labels.theme }}
      />
    </LocaleContext.Provider>,
  );

  expect(
    container.querySelector(`[aria-label="${labels.locale.label}"]`),
  ).not.toBeNull();
  expect(
    container.querySelector(`[aria-label="${labels.theme.label}"]`),
  ).not.toBeNull();
  unmount();
});
