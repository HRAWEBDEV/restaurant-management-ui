import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  CATALOG_STATIONS_PATH,
  createStation,
  deleteStation,
  getCreateStationErrorStatus,
  getDeleteStationErrorStatus,
  getReorderStationsErrorStatus,
  getStations,
  getStationsErrorStatus,
  getUpdateStationErrorStatus,
  reorderStations,
  updateStation,
} from "../catalog-station-service";

const WORKSPACE_ID = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const STATION_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const OTHER_STATION_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const station = {
  id: STATION_ID,
  workspaceId: WORKSPACE_ID,
  name: "آشپزخانه گرم",
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const otherStation = {
  ...station,
  id: OTHER_STATION_ID,
  name: "سرد",
  position: 1,
};

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

test("gets the engine stations endpoint and returns the parsed response", async () => {
  const response = { stations: [station, otherStation] };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getStations();

  expect(api.get).toHaveBeenCalledWith(CATALOG_STATIONS_PATH);
  expect(result).toEqual(response);
});

test("rejects when the stations list response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { stations: [{}] } });

  await expect(getStations()).rejects.toThrow();
});

test("detects the stations list error statuses", () => {
  expect(getStationsErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getStationsErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getStationsErrorStatus(new Error("boom"))).toBeNull();
  expect(getStationsErrorStatus({ response: { status: 403 } })).toBeNull();
});

test("posts the engine stations endpoint and returns the parsed response", async () => {
  const response = { station };
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await createStation({ name: "آشپزخانه گرم" });

  expect(api.post).toHaveBeenCalledWith(CATALOG_STATIONS_PATH, {
    name: "آشپزخانه گرم",
  });
  expect(result).toEqual(response);
});

test("rejects invalid create station input before sending the request", async () => {
  await expect(createStation({ name: "" })).rejects.toThrow();
  await expect(
    createStation({ name: "ا".repeat(101) })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("detects the create station error statuses", () => {
  expect(getCreateStationErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getCreateStationErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getCreateStationErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getCreateStationErrorStatus(new Error("boom"))).toBeNull();
});

test("patches a station name and returns the parsed response", async () => {
  const response = { station: { ...station, name: "آشپزخانه داغ" } };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await updateStation(STATION_ID, { name: "آشپزخانه داغ" });

  expect(api.patch).toHaveBeenCalledWith(
    `${CATALOG_STATIONS_PATH}/${STATION_ID}`,
    { name: "آشپزخانه داغ" }
  );
  expect(result).toEqual(response);
});

test("patches a station position and returns the parsed response", async () => {
  const response = { station: { ...station, position: 2 } };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await updateStation(STATION_ID, { position: 2 });

  expect(api.patch).toHaveBeenCalledWith(
    `${CATALOG_STATIONS_PATH}/${STATION_ID}`,
    { position: 2 }
  );
  expect(result).toEqual(response);
});

test("rejects an invalid position before sending the request", async () => {
  await expect(updateStation(STATION_ID, { position: -1 })).rejects.toThrow();
  await expect(updateStation(STATION_ID, { position: 0.5 })).rejects.toThrow();

  expect(api.patch).not.toHaveBeenCalled();
});

test("detects the update station error statuses", () => {
  expect(getUpdateStationErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getUpdateStationErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateStationErrorStatus(new Error("boom"))).toBeNull();
});

test("reorders stations against the reorder endpoint and returns the parsed response", async () => {
  const response = { stations: [otherStation, station] };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const stationIds = [OTHER_STATION_ID, STATION_ID];
  const result = await reorderStations({ stationIds });

  expect(api.patch).toHaveBeenCalledWith(
    `${CATALOG_STATIONS_PATH}/reorder`,
    { stationIds }
  );
  expect(result).toEqual(response);
});

test("rejects a reorder body with invalid ids before sending the request", async () => {
  await expect(
    reorderStations({ stationIds: ["not-a-uuid"] })
  ).rejects.toThrow();

  expect(api.patch).not.toHaveBeenCalled();
});

test("passes duplicate ids through to the engine (stale order is a 409)", async () => {
  api.patch.mockResolvedValueOnce({ data: { stations: [] } } as AxiosResponse);

  await reorderStations({ stationIds: [STATION_ID, STATION_ID] });

  expect(api.patch).toHaveBeenCalledWith(
    `${CATALOG_STATIONS_PATH}/reorder`,
    { stationIds: [STATION_ID, STATION_ID] }
  );
});

test("detects the reorder stations error statuses", () => {
  expect(getReorderStationsErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getReorderStationsErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getReorderStationsErrorStatus(new Error("boom"))).toBeNull();
});

test("deletes a station and returns the parsed response", async () => {
  const response = { station };
  api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await deleteStation(STATION_ID);

  expect(api.delete).toHaveBeenCalledWith(
    `${CATALOG_STATIONS_PATH}/${STATION_ID}`
  );
  expect(result).toEqual(response);
});

test("detects the delete station error statuses", () => {
  expect(getDeleteStationErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getDeleteStationErrorStatus(axiosErrorWithStatus(409))).toBeNull();
  expect(getDeleteStationErrorStatus(new Error("boom"))).toBeNull();
});
