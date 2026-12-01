import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import {
  LocaleContext,
  type LocaleContextValue,
} from "@/internalization/locale-context";
import { localeNames, type Locale } from "@/internalization/localications";
import fa from "@/internalization/dictionaries/shared/fa.json";

import { SidebarStatus } from "../SidebarStatus";

const labels = fa.sidebar.status;

function getLocaleContextValue(locale: Locale): LocaleContextValue {
  const userLocaleTimeZone = "Asia/Tehran";

  if (locale === "fa") {
    return { locale, ...localeNames.fa, userLocaleTimeZone };
  }

  return { locale, ...localeNames.en, userLocaleTimeZone };
}

function renderStatus(
  locale: Locale = "fa",
  sidebarLabels = labels,
) {
  return render(
    <LocaleContext.Provider value={getLocaleContextValue(locale)}>
      <SidebarStatus labels={sidebarLabels} />
    </LocaleContext.Provider>,
  );
}

function setNavigatorOnLine(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", {
    configurable: true,
    value,
  });
}

afterEach(() => {
  vi.useRealTimers();
  setNavigatorOnLine(true);
  cleanup();
});

test("renders the formatted local time and Jalali date after mount", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T10:30:00"));

  const { container, unmount } = renderStatus();

  const clock = container.querySelector(".tabular-nums");
  expect(clock).not.toBeNull();
  expect(clock?.textContent).toContain("۱۰:۳۰");
  expect(clock?.textContent?.length).toBeGreaterThan(5);
  unmount();
});

test("renders a green wifi icon while online", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T10:30:00"));

  const { container, unmount } = renderStatus();

  expect(container.querySelector("svg.lucide-wifi")).not.toBeNull();
  expect(container.querySelector("svg.lucide-wifi-off")).toBeNull();
  expect(container.querySelector(".text-success")).not.toBeNull();
  expect(container.querySelector(".text-destructive")).toBeNull();
  unmount();
});

test("updates the clock as time passes", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T10:30:00"));

  const { container, unmount } = renderStatus();

  const before = container.querySelector(".tabular-nums")?.textContent;
  act(() => {
    vi.advanceTimersByTime(60 * 60 * 1000);
  });
  const after = container.querySelector(".tabular-nums")?.textContent;

  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(after).not.toEqual(before);
  unmount();
});

test("switches to the offline state when the offline event fires", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T10:30:00"));
  setNavigatorOnLine(false);

  const { container, unmount } = renderStatus();

  act(() => {
    window.dispatchEvent(new Event("offline"));
  });

  expect(container.querySelector("svg.lucide-wifi-off")).not.toBeNull();
  expect(container.querySelector("svg.lucide-wifi")).toBeNull();
  expect(container.querySelector(".text-destructive")).not.toBeNull();
  expect(container.querySelector(".text-success")).toBeNull();
  unmount();
});

test("switches back to the online state when the online event fires", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T10:30:00"));
  setNavigatorOnLine(false);

  const { container, unmount } = renderStatus();

  act(() => {
    window.dispatchEvent(new Event("offline"));
  });
  setNavigatorOnLine(true);
  act(() => {
    window.dispatchEvent(new Event("online"));
  });

  expect(container.querySelector("svg.lucide-wifi")).not.toBeNull();
  expect(container.querySelector("svg.lucide-wifi-off")).toBeNull();
  expect(container.querySelector(".text-success")).not.toBeNull();
  expect(container.querySelector(".text-destructive")).toBeNull();
  unmount();
});

test("formats dates with the Gregorian calendar for en", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T10:30:00"));

  const { container, unmount } = renderStatus("en");

  const clock = container.querySelector(".tabular-nums");
  expect(clock).not.toBeNull();
  expect(clock?.textContent).toContain("10:30");
  expect(clock?.textContent).toContain("June");
  unmount();
});

test("shows the calendar when the calendar button is clicked", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T10:30:00"));

  const { container, unmount } = renderStatus();

  const trigger = container.querySelector('[aria-label="تقویم"]');
  expect(trigger).not.toBeNull();
  expect(document.querySelector('[data-slot="calendar"]')).toBeNull();

  act(() => {
    fireEvent.click(trigger as Element);
  });

  expect(document.querySelector('[data-slot="calendar"]')).not.toBeNull();
  unmount();
});
