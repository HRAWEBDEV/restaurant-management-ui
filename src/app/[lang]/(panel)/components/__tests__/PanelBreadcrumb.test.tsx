import "@testing-library/jest-dom/vitest";
import type React from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { PanelBreadcrumb } from "../PanelBreadcrumb";

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn(() => "/") }));

vi.mock("next/navigation", () => ({ usePathname }));

const items = [
  {
    title: "Dining view",
    url: "dining-view",
    items: [
      { title: "Tables rack", url: "tables-rack" },
      { title: "Kitchen board", url: "kitchen-board" },
    ],
  },
  { title: "New order", url: "new-order" },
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

test("renders the active flat item title", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/new-order");

  expect(container.textContent).toContain("New order");
});

test("renders the active sub item title", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/kitchen-board");

  expect(container.textContent).toContain("Kitchen board");
});

test("marks the page as current", () => {
  const { container } = renderBreadcrumb("/fa/org-1/ws-1/new-order");

  expect(container.querySelector('[aria-current="page"]')).not.toBeNull();
});
