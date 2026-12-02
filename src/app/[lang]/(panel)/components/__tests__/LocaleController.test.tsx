import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import {
  LocaleContext,
  type LocaleContextValue,
} from "@/internalization/locale-context";
import {
  localeNames,
  type Locale,
} from "@/internalization/localications";
import fa from "@/internalization/dictionaries/shared/fa.json";
import { withLocale } from "@/hooks/use-locale-switch";

import { LocaleController } from "../LocaleController";

const labels = fa.header.tools.locale;

const { replaceSpy } = vi.hoisted(() => ({ replaceSpy: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceSpy }),
  usePathname: () => "/fa",
}));

function getLocaleContextValue(locale: Locale): LocaleContextValue {
  return { locale, ...localeNames[locale], userLocaleTimeZone: "UTC" };
}

function renderController() {
  return render(
    <LocaleContext.Provider value={getLocaleContextValue("fa")}>
      <LocaleController labels={labels} />
    </LocaleContext.Provider>,
  );
}

function setLocaleCookieForTest(value: string | undefined) {
  document.cookie = `locale=${value ?? ""}; path=/`;
}

function openMenu(container: Element) {
  const trigger = container.querySelector(`[aria-label="${labels.label}"]`);
  act(() => {
    fireEvent.click(trigger as Element);
  });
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

test("renders a ghost trigger labeled with the locale label showing the icon and active short name badge", () => {
  const { container, unmount } = renderController();

  const trigger = container.querySelector(`[aria-label="${labels.label}"]`);
  expect(trigger).not.toBeNull();
  expect(trigger?.getAttribute("title")).toBe(labels.label);
  expect(trigger?.querySelector("svg.lucide-languages")).not.toBeNull();

  const badge = container.querySelector('[data-slot="badge"]');
  expect(badge).not.toBeNull();
  expect(badge?.textContent).toBe(localeNames.fa.shortName);
  unmount();
});

test("lists only the active locales with their native names", () => {
  const { container, unmount } = renderController();

  openMenu(container);

  const items = document.querySelectorAll('[data-slot="dropdown-menu-item"]');
  expect(items).toHaveLength(2);
  expect(items[0].textContent).toContain(localeNames.fa.name);
  expect(items[1].textContent).toContain(localeNames.en.name);
  unmount();
});

test("switches the locale by setting the cookie and navigating", () => {
  const { container, unmount } = renderController();

  openMenu(container);

  const items = document.querySelectorAll('[data-slot="dropdown-menu-item"]');
  const enItem = Array.from(items).find((item) =>
    item.textContent?.includes(localeNames.en.name),
  );
  expect(enItem).toBeDefined();

  act(() => {
    fireEvent.click(enItem as Element);
  });

  expect(document.cookie).toContain("locale=en");
  expect(replaceSpy).toHaveBeenCalledWith("/en");
  unmount();
});

test("does not navigate when the active locale is selected", () => {
  const { container, unmount } = renderController();

  openMenu(container);

  const items = document.querySelectorAll('[data-slot="dropdown-menu-item"]');
  const faItem = Array.from(items).find((item) =>
    item.textContent?.includes(localeNames.fa.name),
  );

  act(() => {
    fireEvent.click(faItem as Element);
  });

  expect(document.cookie).not.toContain("locale=fa");
  expect(replaceSpy).not.toHaveBeenCalled();
  unmount();
});
