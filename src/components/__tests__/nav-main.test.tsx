import "@testing-library/jest-dom/vitest";
import type React from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";

import { DirectionProvider } from "@/components/ui/direction";
import { SidebarProvider } from "@/components/ui/sidebar";

import { NavMain, NavSearch } from "../nav-main";
import type { NavMainItem } from "../app-sidebar";

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn(() => "/") }));

vi.mock("next/navigation", () => ({ usePathname }));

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

function renderNavMain(
  query = "",
  props: Partial<React.ComponentProps<typeof NavMain>> = {},
) {
  return render(
    <DirectionProvider direction="rtl">
      <SidebarProvider>
        <NavMain
          items={items}
          query={query}
          notFoundLabel="No items found"
          {...props}
        />
      </SidebarProvider>
    </DirectionProvider>,
  );
}

afterEach(() => {
  cleanup();
  usePathname.mockReturnValue("/");
});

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

test("prefixes sub item hrefs with the tenant base path", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1/dining-view");
  const { container } = renderNavMain("dining");

  const hrefs = Array.from(
    container.querySelectorAll('a[data-slot="sidebar-menu-sub-button"]'),
  ).map((anchor) => anchor.getAttribute("href"));

  expect(hrefs).toEqual([
    "/fa/org-1/ws-1/tables-rack",
    "/fa/org-1/ws-1/kitchen-board",
  ]);
});

test("renders sub item anchors without href when no tenant base path is present", () => {
  usePathname.mockReturnValue("/fa");
  const { container } = renderNavMain("dining");

  const anchors = container.querySelectorAll(
    'a[data-slot="sidebar-menu-sub-button"]',
  );

  expect(anchors.length).toBeGreaterThan(0);
  for (const anchor of anchors) {
    expect(anchor.getAttribute("href")).toBeNull();
  }
});

test("renders flat items as links when the tenant base path is present", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1");
  const { container } = renderNavMain();

  const flatLink = container.querySelector('a[data-slot="sidebar-menu-button"]');

  expect(flatLink?.getAttribute("href")).toBe("/fa/org-1/ws-1/new-order");
});

test("renders flat items as buttons when no tenant base path is present", () => {
  const { container } = renderNavMain();

  const flatItem = container.querySelector('[data-slot="sidebar-menu-button"]');

  expect(flatItem?.tagName).toBe("BUTTON");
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

test("renders the bookmark control only on items without sub items", () => {
  const { container } = renderNavMain("", { bookmarkLabel: "Bookmark" });

  const bookmarks = container.querySelectorAll('[aria-label="Bookmark"]');

  expect(bookmarks).toHaveLength(1);
});

test("invokes onBookmarkToggle with the item when the bookmark is clicked", () => {
  const onBookmarkToggle = vi.fn();
  const { getByRole } = renderNavMain("", {
    bookmarkLabel: "Bookmark",
    onBookmarkToggle,
  });

  fireEvent.click(getByRole("button", { name: "Bookmark" }));

  expect(onBookmarkToggle).toHaveBeenCalledWith(items[1]);
});

test("invokes onBookmarkToggle when the bookmark is activated with the keyboard", () => {
  const onBookmarkToggle = vi.fn();
  const { getByRole } = renderNavMain("", {
    bookmarkLabel: "Bookmark",
    onBookmarkToggle,
  });

  fireEvent.keyDown(getByRole("button", { name: "Bookmark" }), {
    key: "Enter",
  });

  expect(onBookmarkToggle).toHaveBeenCalledWith(items[1]);
});

test("marks the bookmark as pressed when the item url is bookmarked", () => {
  const { getByRole } = renderNavMain("", {
    bookmarkLabel: "Bookmark",
    bookmarkedUrls: new Set(["new-order"]),
  });

  expect(getByRole("button", { name: "Bookmark" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("invokes onBookmarkToggle with the sub item when its bookmark is clicked", () => {
  const onBookmarkToggle = vi.fn();
  const { container } = renderNavMain("dining", {
    bookmarkLabel: "Bookmark",
    onBookmarkToggle,
  });

  const subBookmark = container.querySelector(
    'a[data-slot="sidebar-menu-sub-button"] [aria-label="Bookmark"]',
  ) as HTMLElement | null;

  fireEvent.click(subBookmark!);

  expect(onBookmarkToggle).toHaveBeenCalledWith({
    title: "Tables rack",
    url: "tables-rack",
  });
});

test("marks the sub item bookmark as pressed when the sub item url is bookmarked", () => {
  const { container } = renderNavMain("dining", {
    bookmarkLabel: "Bookmark",
    bookmarkedUrls: new Set(["tables-rack"]),
  });

  const subBookmark = container.querySelector(
    'a[data-slot="sidebar-menu-sub-button"] [aria-label="Bookmark"]',
  );

  expect(subBookmark).toHaveAttribute("aria-pressed", "true");
});

test("renders only bookmarked leaf items when onlyBookmarks is on", () => {
  const { container } = renderNavMain("", {
    bookmarkedUrls: new Set(["new-order"]),
    onlyBookmarks: true,
  });

  expect(hasTitle(container, "New order")).toBe(true);
  expect(hasTitle(container, "Dining view")).toBe(false);
  expect(hasTitle(container, "Tables rack")).toBe(false);
});

test("renders a parent item with only its bookmarked sub items when onlyBookmarks is on", () => {
  const { container } = renderNavMain("", {
    bookmarkedUrls: new Set(["tables-rack"]),
    onlyBookmarks: true,
  });

  expect(hasTitle(container, "Dining view")).toBe(true);
  expect(hasTitle(container, "Tables rack")).toBe(true);
  expect(hasTitle(container, "Kitchen board")).toBe(false);
});

test("combines the search query with the bookmarks filter", () => {
  const { container } = renderNavMain("rack", {
    bookmarkedUrls: new Set(["new-order", "tables-rack"]),
    onlyBookmarks: true,
  });

  expect(hasTitle(container, "Tables rack")).toBe(true);
  expect(hasTitle(container, "New order")).toBe(false);
  expect(hasTitle(container, "Kitchen board")).toBe(false);
});

test("renders the not-found state when no bookmarked items match", () => {
  const { container } = renderNavMain("", {
    bookmarkedUrls: new Set<string>(),
    onlyBookmarks: true,
    notFoundLabel: "No items found",
  });

  expect(container.querySelector('[data-slot="sidebar-menu-button"]')).toBeNull();
  expect(container.textContent).toContain("No items found");
});

test("marks the flat item as active when its href matches the pathname", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1/new-order");
  const { container } = renderNavMain();

  const button = container.querySelector('[data-slot="sidebar-menu-button"]');

  expect(button).toHaveAttribute("data-active");
  expect(button?.className).toContain("data-active:bg-primary");
});

test("does not mark items as active when the pathname does not match", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1/dining-view");
  const { container } = renderNavMain();

  const trigger = container.querySelector(
    '[data-slot="collapsible-trigger"]',
  );
  const flatButton = container.querySelector(
    '[data-slot="sidebar-menu-button"]',
  );

  expect(trigger).not.toHaveAttribute("data-active");
  expect(flatButton).not.toHaveAttribute("data-active");
});

test("marks the sub item as active when its href matches the pathname", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1/tables-rack");
  const { container } = renderNavMain("dining");

  const subButtons = container.querySelectorAll(
    'a[data-slot="sidebar-menu-sub-button"]',
  );

  expect(subButtons[0]).toHaveAttribute("data-active");
  expect(subButtons[1]).not.toHaveAttribute("data-active");
});

test("does not mark the parent item as active when one of its sub items is active", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1/kitchen-board");
  const { container } = renderNavMain();

  const trigger = container.querySelector(
    '[data-slot="collapsible-trigger"]',
  );

  expect(trigger).not.toHaveAttribute("data-active");
});

test("toggles the bookmarks filter from the search bookmark button", () => {
  const onToggleBookmarks = vi.fn();
  const { getByRole } = render(
    <DirectionProvider direction="rtl">
      <SidebarProvider>
        <NavSearch
          labels={{ placeholder: "Search", bookmarks: "Bookmarks" }}
          query=""
          onQueryChange={() => {}}
          onlyBookmarks={false}
          onToggleBookmarks={onToggleBookmarks}
        />
      </SidebarProvider>
    </DirectionProvider>,
  );

  const button = getByRole("button", { name: "Bookmarks" });

  expect(button).toHaveAttribute("aria-pressed", "false");

  fireEvent.click(button);

  expect(onToggleBookmarks).toHaveBeenCalledTimes(1);
});
