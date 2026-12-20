import { describe, expect, it } from "vitest";

import {
  stationsResponseSchema,
  taxClassesResponseSchema,
} from "../catalog-settings-schema";

const WORKSPACE_ID = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const taxClass = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: WORKSPACE_ID,
  name: "مالیات ارزش افزوده",
  rate: 900,
  isDefault: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const station = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId: WORKSPACE_ID,
  name: "آشپزخانه گرم",
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("taxClassesResponseSchema", () => {
  it("parses the engine response", () => {
    expect(taxClassesResponseSchema.parse({ taxClasses: [taxClass] })).toEqual({
      taxClasses: [taxClass],
    });
  });

  it("rejects a tax class with a missing field", () => {
    expect(
      taxClassesResponseSchema.safeParse({
        taxClasses: [{ ...taxClass, isDefault: undefined }],
      }).success
    ).toBe(false);
  });
});

describe("stationsResponseSchema", () => {
  it("parses the engine response", () => {
    expect(stationsResponseSchema.parse({ stations: [station] })).toEqual({
      stations: [station],
    });
  });

  it("rejects a station with a non-integer position", () => {
    expect(
      stationsResponseSchema.safeParse({
        stations: [{ ...station, position: 1.5 }],
      }).success
    ).toBe(false);
  });
});
