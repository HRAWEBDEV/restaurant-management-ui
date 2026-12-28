import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  ACTIVITY_PATH,
  activityChangeMapSchema,
  activityResponseSchema,
  getActivity,
  getActivityErrorStatus,
  getActivityQueryKey,
} from "../activity-service";

const row = {
  id: 7,
  organizationId: "0d5b7a3c-2e01-4c2a-9e1f-8f3c1a4e6b7d",
  workspaceId: "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01",
  actorUserId: "user-1",
  actorLabel: "Hamid",
  source: "api",
  action: "updated",
  entityType: "catalog_category",
  entityId: "c1",
  summary: 'Hamid updated category "Drinks"',
  changes: { name: { from: "Drinks", to: "Beverages" } },
  metadata: null,
  createdAt: "2026-12-28T10:00:00.000Z",
};

const response = { activity: [row] };

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

test("gets the activity feed scoped to one entity and parses the response", async () => {
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getActivity({
    entityType: "catalog_category",
    entityId: "c1",
  });

  expect(api.get).toHaveBeenCalledWith(ACTIVITY_PATH, {
    params: { entityType: "catalog_category", entityId: "c1" },
  });
  expect(result.activity).toHaveLength(1);
  expect(result.activity[0]).toMatchObject({
    action: "updated",
    actorLabel: "Hamid",
  });
});

test("serializes the cursor and page size only when set", async () => {
  api.get.mockResolvedValueOnce({ data: { activity: [] } } as AxiosResponse);

  await getActivity({
    entityType: "catalog_category",
    entityId: "c1",
    before: 42,
    limit: 20,
  });

  expect(api.get).toHaveBeenLastCalledWith(ACTIVITY_PATH, {
    params: {
      entityType: "catalog_category",
      entityId: "c1",
      before: "42",
      limit: "20",
    },
  });
});

test("rejects a response whose rows drift from the entity shape", () => {
  expect(() =>
    activityResponseSchema.parse({ activity: [{ ...row, action: undefined }] }),
  ).toThrow();
});

test("narrowing accepts the writer's per-field diff and rejects other shapes", () => {
  expect(
    activityChangeMapSchema.safeParse({ name: { from: 1, to: 2 } }).success,
  ).toBe(true);
  expect(activityChangeMapSchema.safeParse(["not-an-object"]).success).toBe(
    false,
  );
  expect(activityChangeMapSchema.safeParse(null).success).toBe(false);
});

test("maps 401 and 403 to their statuses and others to null", () => {
  expect(getActivityErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getActivityErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getActivityErrorStatus(axiosErrorWithStatus(500))).toBeNull();
  expect(getActivityErrorStatus(new Error("network"))).toBeNull();
});

test("builds per-entity cache keys under the stable feed path", () => {
  expect(getActivityQueryKey({ entityType: "catalog_category", entityId: "c1" })).toEqual([
    ACTIVITY_PATH,
    "catalog_category",
    "c1",
  ]);
});
