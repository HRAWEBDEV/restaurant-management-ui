import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import {
  LocaleContext,
  type LocaleContextValue,
} from "@/internalization/locale-context";
import { localeNames, type Locale } from "@/internalization/localications";

import { useLocaleSwitch, withLocale } from "../use-locale-switch";

const { replaceSpy } = vi.hoisted(() => ({ replaceSpy: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceSpy }),
  usePathname: () => "/fa/organizations",
}));

function Probe() {
  const { locale, activeLocales, selectLocale } = useLocaleSwitch();

  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="active-locales">{activeLocales.join(",")}</span>
      <button
        type="button"
        data-testid="select-en"
        onClick={() => selectLocale("en")}
      >
        select en
      </button>
      <button
        type="button"
        data-testid="select-fa"
        onClick={() => selectLocale("fa")}
      >
        select fa
      </button>
    </div>
  );
}

function renderHook(locale: Locale = "fa") {
  const localeContextValue: LocaleContextValue = {
    locale,
    ...localeNames[locale],
    userLocaleTimeZone: "UTC",
  };

  return render(
    <LocaleContext.Provider value={localeContextValue}>
      <Probe />
    </LocaleContext.Provider>,
  );
}

function setLocaleCookieForTest(value: string | undefined) {
  document.cookie = `locale=${value ?? ""}; path=/`;
}

afterEach(() => {
  setLocaleCookieForTest(undefined);
  replaceSpy.mockClear();
  cleanup();
});

test("resolves the locale-prefixed path for the requested locale", () => {
  expect(withLocale("/fa", "en")).toBe("/en");
  expect(withLocale("/fa/organizations", "en")).toBe("/en/organizations");
});

test("exposes the active locale and the list of active locales", () => {
  renderHook();

  expect(screen.getByTestId("locale").textContent).toBe("fa");
  expect(screen.getByTestId("active-locales").textContent).toBe("fa,en");
});

test("switches the locale by setting the cookie and navigating to the swapped path", () => {
  renderHook();

  act(() => {
    screen.getByTestId("select-en").click();
  });

  expect(document.cookie).toContain("locale=en");
  expect(replaceSpy).toHaveBeenCalledWith("/en/organizations");
});

test("does not navigate when the active locale is selected", () => {
  renderHook();

  act(() => {
    screen.getByTestId("select-fa").click();
  });

  expect(document.cookie).not.toContain("locale=fa");
  expect(replaceSpy).not.toHaveBeenCalled();
});
