import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { DirectionProvider } from "@/components/ui/direction";
import { SidebarProvider } from "@/components/ui/sidebar";

import { NavMain } from "../nav-main";
import type { NavMainItem } from "../app-sidebar";

const items: NavMainItem[] = [
  {
    title: "Dining view",
    url: "dining-view",
    items: [
      { title: "Tables rack", url: "tables-rack" },
      { title: "Kitchen board", url: "kitchen-board" },
    ],
  },
  {
    title: "New order",
    url: "new-order",
  },
];

function renderNavMain(query = "") {
  return render(
    <DirectionProvider direction="rtl">
      <SidebarProvider>
        <NavMain items={items} query={query} notFoundLabel="No items found" />
      </SidebarProvider>
    </DirectionProvider>,
  );
}

afterEach(cleanup);

function hasTitle(container: HTMLElement, title: string): boolean {
  return Array.from(container.querySelectorAll("span")).some(
    (span) => span.textContent === title,
  );
}

test("renders all items when the query is empty", () => {
  const { container } = renderNavMain();

  expect(hasTitle(container, "Dining view")).toBe(true);
  expect(hasTitle(container, "New order")).toBe(true);
  expect(container.querySelector("mark")).toBeNull();
});

test("renders an item with all its sub items when its title matches", () => {
  const { container } = renderNavMain("dining");

  expect(hasTitle(container, "Dining view")).toBe(true);
  expect(hasTitle(container, "Tables rack")).toBe(true);
  expect(hasTitle(container, "Kitchen board")).toBe(true);
  expect(hasTitle(container, "New order")).toBe(false);
});

test("renders only the matching sub items when the item title does not match", () => {
  const { container } = renderNavMain("rack");

  expect(hasTitle(container, "Dining view")).toBe(true);
  expect(hasTitle(container, "Tables rack")).toBe(true);
  expect(hasTitle(container, "Kitchen board")).toBe(false);
  expect(hasTitle(container, "New order")).toBe(false);
});

test("matches sub items and item titles case-insensitively", () => {
  const { container } = renderNavMain("ORDER");

  expect(hasTitle(container, "New order")).toBe(true);
  expect(hasTitle(container, "Dining view")).toBe(false);
});

test("renders no items when nothing matches the query", () => {
  const { container } = renderNavMain("unknown");

  expect(container.querySelector('[data-slot="sidebar-menu-button"]')).toBeNull();
  expect(container.textContent).toContain("No items found");
  expect(container.textContent).toContain("unknown");
});

test("highlights the matched query inside titles", () => {
  const { container } = renderNavMain("rack");

  const marks = container.querySelectorAll("mark");

  expect(marks).toHaveLength(1);
  expect(marks[0].textContent).toBe("rack");
});
