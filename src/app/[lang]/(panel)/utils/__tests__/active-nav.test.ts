import { describe, expect, test } from "vitest";

import {
  findActiveNavTitle,
  isActiveNavUrl,
  resolveNavItemHref,
} from "../active-nav";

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

describe("resolveNavItemHref", () => {
  test("prefixes the url with the tenant base path", () => {
    expect(resolveNavItemHref("/fa/org-1/ws-1/new-order", "tables-rack")).toBe(
      "/fa/org-1/ws-1/tables-rack",
    );
  });

  test("returns null when there is no tenant base path", () => {
    expect(resolveNavItemHref("/fa", "tables-rack")).toBeNull();
  });
});

describe("isActiveNavUrl", () => {
  test("is true when the pathname equals the built href", () => {
    expect(isActiveNavUrl("/fa/org-1/ws-1/new-order", "new-order")).toBe(true);
  });

  test("is true when the pathname is nested under the built href", () => {
    expect(isActiveNavUrl("/fa/org-1/ws-1/new-order/123", "new-order")).toBe(
      true,
    );
  });

  test("is false when the pathname does not match", () => {
    expect(isActiveNavUrl("/fa/org-1/ws-1/dining-view", "new-order")).toBe(
      false,
    );
  });

  test("is false when there is no tenant base path", () => {
    expect(isActiveNavUrl("/fa", "new-order")).toBe(false);
  });

  test("does not match urls that merely share a prefix", () => {
    expect(isActiveNavUrl("/fa/org-1/ws-1/new-order-x", "new-order")).toBe(
      false,
    );
  });
});

describe("findActiveNavTitle", () => {
  test("returns the matching flat item title", () => {
    expect(findActiveNavTitle(items, "/fa/org-1/ws-1/new-order")).toBe(
      "New order",
    );
  });

  test("returns the matching sub item title", () => {
    expect(findActiveNavTitle(items, "/fa/org-1/ws-1/kitchen-board")).toBe(
      "Kitchen board",
    );
  });

  test("returns null when nothing matches", () => {
    expect(findActiveNavTitle(items, "/fa/org-1/ws-1/unknown")).toBeNull();
  });

  test("returns null when there is no tenant base path", () => {
    expect(findActiveNavTitle(items, "/fa")).toBeNull();
  });
});
