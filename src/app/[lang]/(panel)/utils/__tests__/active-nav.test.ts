import { describe, expect, test } from "vitest";

import {
  findActiveNavTitle,
  findActiveNavTrail,
  isActiveNavUrl,
  resolveNavItemHref,
} from "../active-nav";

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

describe("resolveNavItemHref", () => {
  test("prefixes the url with the tenant base path", () => {
    expect(resolveNavItemHref("/fa/org-1/ws-1/floor", "floor/sections")).toBe(
      "/fa/org-1/ws-1/floor/sections",
    );
  });

  test("returns null when there is no tenant base path", () => {
    expect(resolveNavItemHref("/fa", "floor/sections")).toBeNull();
  });
});

describe("isActiveNavUrl", () => {
  test("is true when the pathname equals the built href", () => {
    expect(isActiveNavUrl("/fa/org-1/ws-1/floor/sections", "floor/sections")).toBe(
      true,
    );
  });

  test("is true when the pathname is nested under the built href", () => {
    expect(isActiveNavUrl("/fa/org-1/ws-1/floor/sections/123", "floor/sections")).toBe(
      true,
    );
  });

  test("is false when the pathname does not match", () => {
    expect(isActiveNavUrl("/fa/org-1/ws-1/reservations", "floor/sections")).toBe(
      false,
    );
  });

  test("is false when there is no tenant base path", () => {
    expect(isActiveNavUrl("/fa", "floor/sections")).toBe(false);
  });

  test("does not match urls that merely share a prefix", () => {
    expect(isActiveNavUrl("/fa/org-1/ws-1/floor/sections-x", "floor/sections")).toBe(
      false,
    );
  });
});

describe("findActiveNavTitle", () => {
  test("returns the matching flat item title", () => {
    expect(findActiveNavTitle(items, "/fa/org-1/ws-1/reservations")).toBe(
      "Reservations",
    );
  });

  test("returns the matching sub item title", () => {
    expect(findActiveNavTitle(items, "/fa/org-1/ws-1/floor/sections")).toBe(
      "Sections",
    );
  });

  test("returns null when nothing matches", () => {
    expect(findActiveNavTitle(items, "/fa/org-1/ws-1/unknown")).toBeNull();
  });

  test("returns null when there is no tenant base path", () => {
    expect(findActiveNavTitle(items, "/fa")).toBeNull();
  });
});

describe("findActiveNavTrail", () => {
  test("returns the parent group with the active sub item", () => {
    expect(findActiveNavTrail(items, "/fa/org-1/ws-1/floor/tables")).toEqual({
      group: items[0],
      item: items[0].items?.[1],
    });
  });

  test("returns a null group for flat items", () => {
    expect(findActiveNavTrail(items, "/fa/org-1/ws-1/reservations")).toEqual({
      group: null,
      item: items[1],
    });
  });

  test("returns null when nothing matches", () => {
    expect(findActiveNavTrail(items, "/fa/org-1/ws-1/unknown")).toBeNull();
  });

  test("returns null when there is no tenant base path", () => {
    expect(findActiveNavTrail(items, "/fa")).toBeNull();
  });
});
