import { describe, expect, test } from "vitest";

import { getTenantBasePath } from "../get-tenant-base-path";

describe("getTenantBasePath", () => {
  test("returns the lang, organization and workspace segments", () => {
    expect(getTenantBasePath("/fa/org-1/ws-1/organizations")).toBe(
      "/fa/org-1/ws-1",
    );
  });

  test("returns the base path regardless of extra page segments", () => {
    expect(getTenantBasePath("/fa/org-1/ws-1")).toBe("/fa/org-1/ws-1");
  });

  test("returns an empty string when the tenant segments are missing", () => {
    expect(getTenantBasePath("/fa")).toBe("");
    expect(getTenantBasePath("/fa/org-1")).toBe("");
    expect(getTenantBasePath("/")).toBe("");
  });
});
