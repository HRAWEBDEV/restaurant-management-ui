import { describe, expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  CATALOG_STATIONS_PATH,
  CATALOG_TAX_CLASSES_PATH,
  getStations,
  getStationsErrorStatus,
  getTaxClasses,
  getTaxClassesErrorStatus,
} from "../catalog-settings-service";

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

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

describe("getTaxClasses", () => {
  test("gets the engine tax classes endpoint and returns the parsed response", async () => {
    const response = { taxClasses: [taxClass] };
    api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await getTaxClasses();

    expect(api.get).toHaveBeenCalledWith(CATALOG_TAX_CLASSES_PATH);
    expect(result).toEqual(response);
  });

  test("rejects when the response does not match the engine schema", async () => {
    api.get.mockResolvedValueOnce({ data: { taxClasses: [{}] } } as AxiosResponse);

    await expect(getTaxClasses()).rejects.toThrow();
  });

  test("detects the list error statuses", () => {
    expect(getTaxClassesErrorStatus(axiosErrorWithStatus(403))).toBe(403);
    expect(getTaxClassesErrorStatus(axiosErrorWithStatus(401))).toBe(401);
    expect(getTaxClassesErrorStatus(new Error("boom"))).toBeNull();
    expect(getTaxClassesErrorStatus({ response: { status: 403 } })).toBeNull();
  });
});

describe("getStations", () => {
  test("gets the engine stations endpoint and returns the parsed response", async () => {
    const response = { stations: [station] };
    api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await getStations();

    expect(api.get).toHaveBeenCalledWith(CATALOG_STATIONS_PATH);
    expect(result).toEqual(response);
  });

  test("rejects when the response does not match the engine schema", async () => {
    api.get.mockResolvedValueOnce({ data: { stations: [{}] } } as AxiosResponse);

    await expect(getStations()).rejects.toThrow();
  });

  test("detects the list error statuses", () => {
    expect(getStationsErrorStatus(axiosErrorWithStatus(403))).toBe(403);
    expect(getStationsErrorStatus(axiosErrorWithStatus(401))).toBe(401);
    expect(getStationsErrorStatus(new Error("boom"))).toBeNull();
  });
});
