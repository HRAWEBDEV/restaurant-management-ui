import { describe, expect, test } from "vitest";

import { parseActiveSlugs } from "../parse-active-slugs";

describe("parseActiveSlugs", () => {
  test("returns null slugs when the path has no slugs", () => {
    expect(parseActiveSlugs("/fa")).toEqual({
      organizationSlug: null,
      workspaceSlug: null,
    });
    expect(parseActiveSlugs("/")).toEqual({
      organizationSlug: null,
      workspaceSlug: null,
    });
  });

  test("returns the organization and workspace slugs from the path", () => {
    expect(parseActiveSlugs("/fa/restaurant/main-branch")).toEqual({
      organizationSlug: "restaurant",
      workspaceSlug: "main-branch",
    });
    expect(parseActiveSlugs("/fa/restaurant/main-branch/orders")).toEqual({
      organizationSlug: "restaurant",
      workspaceSlug: "main-branch",
    });
  });
});
