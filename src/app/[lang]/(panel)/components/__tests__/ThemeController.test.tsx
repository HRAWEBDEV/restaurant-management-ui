import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { ThemeProvider } from "@/components/ui/theme-provider";
import fa from "@/internalization/dictionaries/shared/fa.json";

import { ThemeController } from "../ThemeController";

const labels = fa.header.tools.theme;

const storageKey = "theme";

function renderController(defaultTheme: "light" | "dark" | "system" = "light") {
  return render(
    <ThemeProvider
      attribute="class"
      defaultTheme={defaultTheme}
      enableSystem
      disableTransitionOnChange
    >
      <ThemeController labels={labels} />
    </ThemeProvider>,
  );
}

function resetThemeState() {
  window.localStorage.removeItem(storageKey);
  document.documentElement.classList.remove("light", "dark");
}

afterEach(() => {
  resetThemeState();
  cleanup();
});

test("renders a ghost trigger labeled with the theme label", () => {
  const { container, unmount } = renderController();

  const trigger = container.querySelector(`[aria-label="${labels.label}"]`);
  expect(trigger).not.toBeNull();
  expect(trigger?.getAttribute("title")).toBe(labels.label);
  unmount();
});

test("shows the icon of the active theme", () => {
  const { container, unmount } = renderController("light");

  expect(container.querySelector("svg.lucide-sun")).not.toBeNull();
  expect(container.querySelector("svg.lucide-moon")).toBeNull();
  expect(container.querySelector("svg.lucide-monitor")).toBeNull();
  unmount();
});

test("shows the system icon when the theme follows the system", () => {
  const { container, unmount } = renderController("system");

  expect(container.querySelector("svg.lucide-monitor")).not.toBeNull();
  expect(container.querySelector("svg.lucide-sun")).toBeNull();
  unmount();
});

test("opens the menu listing all themes with labels", () => {
  const { container, unmount } = renderController();

  const trigger = container.querySelector(`[aria-label="${labels.label}"]`);
  expect(document.querySelector('[data-slot="dropdown-menu-item"]')).toBeNull();

  act(() => {
    fireEvent.click(trigger as Element);
  });

  const items = document.querySelectorAll(
    '[data-slot="dropdown-menu-item"]',
  );
  expect(items).toHaveLength(3);
  expect(items[0].textContent).toContain(labels.light);
  expect(items[1].textContent).toContain(labels.dark);
  expect(items[2].textContent).toContain(labels.system);
  unmount();
});

test("switches the theme when a theme is selected", () => {
  const { container, unmount } = renderController("light");

  const trigger = container.querySelector(`[aria-label="${labels.label}"]`);
  act(() => {
    fireEvent.click(trigger as Element);
  });

  const items = document.querySelectorAll('[data-slot="dropdown-menu-item"]');
  const darkItem = Array.from(items).find((item) =>
    item.textContent?.includes(labels.dark),
  );
  expect(darkItem).toBeDefined();

  act(() => {
    fireEvent.click(darkItem as Element);
  });

  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(window.localStorage.getItem(storageKey)).toBe("dark");
  expect(container.querySelector("svg.lucide-moon")).not.toBeNull();
  expect(container.querySelector("svg.lucide-sun")).toBeNull();
  unmount();
});

test("marks the active theme option in the menu", () => {
  const { container, unmount } = renderController("dark");

  const trigger = container.querySelector(`[aria-label="${labels.label}"]`);
  act(() => {
    fireEvent.click(trigger as Element);
  });

  const items = document.querySelectorAll('[data-slot="dropdown-menu-item"]');
  const darkItem = Array.from(items).find((item) =>
    item.textContent?.includes(labels.dark),
  );
  expect(darkItem?.getAttribute("data-active")).toBe("true");
  unmount();
});
