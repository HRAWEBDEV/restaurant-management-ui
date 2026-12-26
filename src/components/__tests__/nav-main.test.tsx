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
    title: "Floor",
    url: "floor",
    items: [
      { title: "Sections", url: "floor/sections" },
      { title: "Tables", url: "floor/tables" },
    ],
  },
  {
    title: "Reservations",
    url: "reservations",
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

  expect(hasTitle(container, "Floor")).toBe(true);
  expect(hasTitle(container, "Reservations")).toBe(true);
  expect(container.querySelector("mark")).toBeNull();
});

test("prefixes sub item hrefs with the tenant base path", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1/floor");
  const { container } = renderNavMain("floor");

  const hrefs = Array.from(
    container.querySelectorAll('a[data-slot="sidebar-menu-sub-button"]'),
  ).map((anchor) => anchor.getAttribute("href"));

  expect(hrefs).toEqual([
    "/fa/org-1/ws-1/floor/sections",
    "/fa/org-1/ws-1/floor/tables",
  ]);
});

test("renders sub item anchors without href when no tenant base path is present", () => {
  usePathname.mockReturnValue("/fa");
  const { container } = renderNavMain("floor");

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

  expect(flatLink?.getAttribute("href")).toBe("/fa/org-1/ws-1/reservations");
});

test("renders flat items as buttons when no tenant base path is present", () => {
  const { container } = renderNavMain();

  const flatItem = container.querySelector('[data-slot="sidebar-menu-button"]');

  expect(flatItem?.tagName).toBe("BUTTON");
});

test("renders an item with all its sub items when its title matches", () => {
  const { container } = renderNavMain("floor");

  expect(hasTitle(container, "Floor")).toBe(true);
  expect(hasTitle(container, "Sections")).toBe(true);
  expect(hasTitle(container, "Tables")).toBe(true);
  expect(hasTitle(container, "Reservations")).toBe(false);
});

test("renders only the matching sub items when the item title does not match", () => {
  const { container } = renderNavMain("tables");

  expect(hasTitle(container, "Floor")).toBe(true);
  expect(hasTitle(container, "Tables")).toBe(true);
  expect(hasTitle(container, "Sections")).toBe(false);
  expect(hasTitle(container, "Reservations")).toBe(false);
});

test("matches sub items and item titles case-insensitively", () => {
  const { container } = renderNavMain("RESERV");

  expect(hasTitle(container, "Reservations")).toBe(true);
  expect(hasTitle(container, "Floor")).toBe(false);
});

test("renders no items when nothing matches the query", () => {
  const { container } = renderNavMain("unknown");

  expect(container.querySelector('[data-slot="sidebar-menu-button"]')).toBeNull();
  expect(container.textContent).toContain("No items found");
  expect(container.textContent).toContain("unknown");
});

test("highlights the matched query inside titles", () => {
  const { container } = renderNavMain("tables");

  const marks = container.querySelectorAll("mark");

  expect(marks).toHaveLength(1);
  expect(marks[0].textContent).toBe("Tables");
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
    bookmarkedUrls: new Set(["reservations"]),
  });

  expect(getByRole("button", { name: "Bookmark" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("invokes onBookmarkToggle with the sub item when its bookmark is clicked", () => {
  const onBookmarkToggle = vi.fn();
  const { container } = renderNavMain("floor", {
    bookmarkLabel: "Bookmark",
    onBookmarkToggle,
  });

  const subBookmark = container.querySelector(
    'a[data-slot="sidebar-menu-sub-button"] [aria-label="Bookmark"]',
  ) as HTMLElement | null;

  fireEvent.click(subBookmark!);

  expect(onBookmarkToggle).toHaveBeenCalledWith({
    title: "Sections",
    url: "floor/sections",
  });
});

test("marks the sub item bookmark as pressed when the sub item url is bookmarked", () => {
  const { container } = renderNavMain("floor", {
    bookmarkLabel: "Bookmark",
    bookmarkedUrls: new Set(["floor/sections"]),
  });

  const subBookmark = container.querySelector(
    'a[data-slot="sidebar-menu-sub-button"] [aria-label="Bookmark"]',
  );

  expect(subBookmark).toHaveAttribute("aria-pressed", "true");
});

test("renders only bookmarked leaf items when onlyBookmarks is on", () => {
  const { container } = renderNavMain("", {
    bookmarkedUrls: new Set(["reservations"]),
    onlyBookmarks: true,
  });

  expect(hasTitle(container, "Reservations")).toBe(true);
  expect(hasTitle(container, "Floor")).toBe(false);
  expect(hasTitle(container, "Sections")).toBe(false);
});

test("renders a parent item with only its bookmarked sub items when onlyBookmarks is on", () => {
  const { container } = renderNavMain("", {
    bookmarkedUrls: new Set(["floor/sections"]),
    onlyBookmarks: true,
  });

  expect(hasTitle(container, "Floor")).toBe(true);
  expect(hasTitle(container, "Sections")).toBe(true);
  expect(hasTitle(container, "Tables")).toBe(false);
});

test("combines the search query with the bookmarks filter", () => {
  const { container } = renderNavMain("tables", {
    bookmarkedUrls: new Set(["reservations", "floor/tables"]),
    onlyBookmarks: true,
  });

  expect(hasTitle(container, "Tables")).toBe(true);
  expect(hasTitle(container, "Reservations")).toBe(false);
  expect(hasTitle(container, "Sections")).toBe(false);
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
  usePathname.mockReturnValue("/fa/org-1/ws-1/reservations");
  const { container } = renderNavMain();

  const button = container.querySelector('[data-slot="sidebar-menu-button"]');

  expect(button).toHaveAttribute("data-active");
  expect(button?.className).toContain("data-active:bg-primary");
});

test("does not mark items as active when the pathname does not match", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1/floor");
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
  usePathname.mockReturnValue("/fa/org-1/ws-1/floor/sections");
  const { container } = renderNavMain("floor");

  const subButtons = container.querySelectorAll(
    'a[data-slot="sidebar-menu-sub-button"]',
  );

  expect(subButtons[0]).toHaveAttribute("data-active");
  expect(subButtons[1]).not.toHaveAttribute("data-active");
});

test("does not mark the parent item as active when one of its sub items is active", () => {
  usePathname.mockReturnValue("/fa/org-1/ws-1/floor/tables");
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
