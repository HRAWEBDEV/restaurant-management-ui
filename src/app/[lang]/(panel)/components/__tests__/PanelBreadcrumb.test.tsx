import "@testing-library/jest-dom/vitest";
import type React from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { PanelBreadcrumb } from "../PanelBreadcrumb";

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn(() => "/") }));

vi.mock("next/navigation", () => ({ usePathname }));

const items = [
  {
    title: "Floor",
    url: "floor",
    items: [
      { title: "Sections", url: "floor/sections" },
      { title: "Tables", url: "floor/tables" },
    ],
  },
  { title: "Reservations", url: "reservations" },
];

function renderBreadcrumb(
  pathname: string,
  props: Partial<React.ComponentProps<typeof PanelBreadcrumb>> = {},
) {
  usePathname.mockReturnValue(pathname);

  return render(
    <PanelBreadcrumb items={items} rootLabel="Home" {...props} />,
  );
}

afterEach(() => {
  cleanup();
  usePathname.mockReturnValue("/");
});

test("renders the root label when no nav item is active", () => {
  const { container } = renderBreadcrumb("/fa");

  expect(container.textContent).toContain("Home");
});

test("renders the root label as plain text when there is no tenant base path", () => {
  const { container } = renderBreadcrumb("/fa");

  expect(container.querySelector("a")).toBeNull();
});

test("links the root crumb to the tenant base path", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/reservations");

  const rootLink = container.querySelector("a[href='/fa/org-1/ws-1']");

  expect(rootLink).not.toBeNull();
  expect(rootLink?.textContent).toBe("Home");
});

test("renders the active flat item title", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/reservations");

  expect(container.textContent).toContain("Reservations");
});

test("renders the active sub item title", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/floor/tables");

  expect(container.textContent).toContain("Tables");
});

test("renders the group crumb before the page for sub items", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/floor/tables");

  expect(container.textContent).toContain("Floor");
  const groupCrumb = Array.from(container.querySelectorAll("li")).find(
    (item) => item.textContent === "Floor",
  );

  expect(groupCrumb).not.toBeNull();
  expect(groupCrumb?.querySelector("a")).toBeNull();
});

test("omits the group crumb for flat items", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/reservations");

  expect(container.textContent).not.toContain("Floor");
});

test("marks the page as current", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/reservations");

  expect(container.querySelector('[aria-current="page"]')).not.toBeNull();
});

test("marks only the page crumb as current", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/floor/tables");

  const current = container.querySelectorAll('[aria-current="page"]');

  expect(current).toHaveLength(1);
  expect(current[0].textContent).toBe("Tables");
});

test("renders separators between crumbs", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/floor/tables");

  expect(
    container.querySelectorAll('[data-slot="breadcrumb-separator"]'),
  ).toHaveLength(2);
});

test("hides the breadcrumb below the lg breakpoint", () => {
  const { container: trailContainer } = renderBreadcrumb(
    "/fa/org-1/ws-1/floor/tables",
  );
  const { container: rootContainer } = renderBreadcrumb("/fa");

  expect(trailContainer.querySelector('[data-slot="breadcrumb"]')).toHaveClass(
    "hidden",
    "lg:flex",
  );
  expect(rootContainer.querySelector('[data-slot="breadcrumb"]')).toHaveClass(
    "hidden",
    "lg:flex",
  );
});
