import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  CATALOG_MODIFIER_GROUPS_PATH,
  archiveModifier,
  archiveModifierGroup,
  attachChildModifierGroup,
  createModifier,
  createModifierGroup,
  detachChildModifierGroup,
  getArchiveModifierErrorStatus,
  getArchiveModifierGroupErrorStatus,
  getAttachChildModifierGroupErrorStatus,
  getChildModifierGroups,
  getChildModifierGroupsErrorStatus,
  getCreateModifierErrorStatus,
  getCreateModifierGroupErrorStatus,
  getDetachChildModifierGroupErrorStatus,
  getGroupChildrenPath,
  getGroupModifiers,
  getGroupModifiersErrorStatus,
  getGroupModifiersPath,
  getModifierGroups,
  getModifierGroupsErrorStatus,
  getUpdateModifierErrorStatus,
  getUpdateModifierGroupErrorStatus,
  updateModifier,
  updateModifierGroup,
} from "../catalog-modifier-service";

const WORKSPACE_ID = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const GROUP_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const CHILD_GROUP_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const MODIFIER_ID = "2f2504e0-4f89-41d3-9a0c-0305e82c3304";

const group = {
  id: GROUP_ID,
  workspaceId: WORKSPACE_ID,
  name: "سس‌ها",
  minSelects: 1,
  maxSelects: 3,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const modifier = {
  id: MODIFIER_ID,
  modifierGroupId: GROUP_ID,
  name: "سس سویا",
  priceDelta: -150,
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const nesting = {
  id: "1f2504e0-4f89-41d3-9a0c-0305e82c3303",
  parentGroupId: GROUP_ID,
  childGroupId: CHILD_GROUP_ID,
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

test("gets the engine modifier groups endpoint and returns the parsed response", async () => {
  const response = { modifierGroups: [group] };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getModifierGroups();

  expect(api.get).toHaveBeenCalledWith(CATALOG_MODIFIER_GROUPS_PATH);
  expect(result).toEqual(response);
});

test("rejects when the groups list response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { modifierGroups: [{}] } });

  await expect(getModifierGroups()).rejects.toThrow();
});

test("detects the groups list error statuses", () => {
  expect(getModifierGroupsErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getModifierGroupsErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getModifierGroupsErrorStatus(new Error("boom"))).toBeNull();
});

test("posts the engine modifier groups endpoint and returns the parsed response", async () => {
  const response = { modifierGroup: group };
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await createModifierGroup({
    name: "سس‌ها",
    minSelects: 1,
    maxSelects: 3,
  });

  expect(api.post).toHaveBeenCalledWith(CATALOG_MODIFIER_GROUPS_PATH, {
    name: "سس‌ها",
    minSelects: 1,
    maxSelects: 3,
  });
  expect(result).toEqual(response);
});

test("rejects invalid create group input before sending the request", async () => {
  await expect(createModifierGroup({ name: "" })).rejects.toThrow();
  await expect(
    createModifierGroup({ name: "ا".repeat(101) })
  ).rejects.toThrow();
  await expect(
    createModifierGroup({ name: "سس‌ها", minSelects: -1 })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("detects the create group error statuses", () => {
  expect(getCreateModifierGroupErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getCreateModifierGroupErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getCreateModifierGroupErrorStatus(new Error("boom"))).toBeNull();
});

test("patches a group and returns the parsed response", async () => {
  const response = { modifierGroup: { ...group, maxSelects: null } };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await updateModifierGroup(GROUP_ID, { maxSelects: null });

  expect(api.patch).toHaveBeenCalledWith(
    `${CATALOG_MODIFIER_GROUPS_PATH}/${GROUP_ID}`,
    { maxSelects: null }
  );
  expect(result).toEqual(response);
});

test("detects the update group error statuses", () => {
  expect(getUpdateModifierGroupErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getUpdateModifierGroupErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateModifierGroupErrorStatus(new Error("boom"))).toBeNull();
});

test("deletes (archives) a group and returns the parsed response", async () => {
  const response = { modifierGroup: { ...group, isActive: false } };
  api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await archiveModifierGroup(GROUP_ID);

  expect(api.delete).toHaveBeenCalledWith(
    `${CATALOG_MODIFIER_GROUPS_PATH}/${GROUP_ID}`
  );
  expect(result).toEqual(response);
});

test("detects the archive group error statuses", () => {
  expect(getArchiveModifierGroupErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getArchiveModifierGroupErrorStatus(axiosErrorWithStatus(409))).toBeNull();
  expect(getArchiveModifierGroupErrorStatus(new Error("boom"))).toBeNull();
});

test("gets the group modifiers endpoint scoped to the group", async () => {
  const response = { modifiers: [modifier] };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getGroupModifiers(GROUP_ID);

  expect(api.get).toHaveBeenCalledWith(getGroupModifiersPath(GROUP_ID));
  expect(result).toEqual(response);
});

test("detects the group modifiers error statuses", () => {
  expect(getGroupModifiersErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getGroupModifiersErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getGroupModifiersErrorStatus(new Error("boom"))).toBeNull();
});

test("posts a modifier into the group's modifiers endpoint", async () => {
  const response = { modifier };
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await createModifier(GROUP_ID, {
    name: "سس سویا",
    priceDelta: -150,
  });

  expect(api.post).toHaveBeenCalledWith(getGroupModifiersPath(GROUP_ID), {
    name: "سس سویا",
    priceDelta: -150,
  });
  expect(result).toEqual(response);
});

test("rejects invalid create modifier input before sending the request", async () => {
  await expect(createModifier(GROUP_ID, { name: "", priceDelta: 0 })).rejects
    .toThrow();
  await expect(
    createModifier(GROUP_ID, { name: "سس", priceDelta: 0.5 })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("detects the create modifier error statuses", () => {
  expect(getCreateModifierErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getCreateModifierErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getCreateModifierErrorStatus(new Error("boom"))).toBeNull();
});

test("patches a modifier scoped to the group", async () => {
  const response = { modifier: { ...modifier, priceDelta: 0 } };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await updateModifier(GROUP_ID, MODIFIER_ID, {
    priceDelta: 0,
  });

  expect(api.patch).toHaveBeenCalledWith(
    `${getGroupModifiersPath(GROUP_ID)}/${MODIFIER_ID}`,
    { priceDelta: 0 }
  );
  expect(result).toEqual(response);
});

test("detects the update modifier error statuses", () => {
  expect(getUpdateModifierErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getUpdateModifierErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateModifierErrorStatus(new Error("boom"))).toBeNull();
});

test("deletes (archives) a modifier scoped to the group", async () => {
  const response = { modifier: { ...modifier, isActive: false } };
  api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await archiveModifier(GROUP_ID, MODIFIER_ID);

  expect(api.delete).toHaveBeenCalledWith(
    `${getGroupModifiersPath(GROUP_ID)}/${MODIFIER_ID}`
  );
  expect(result).toEqual(response);
});

test("detects the archive modifier error statuses", () => {
  expect(getArchiveModifierErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getArchiveModifierErrorStatus(new Error("boom"))).toBeNull();
});

test("gets the group children endpoint with the nesting entries", async () => {
  const response = { children: [{ nesting, group: { ...group, id: CHILD_GROUP_ID } }] };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getChildModifierGroups(GROUP_ID);

  expect(api.get).toHaveBeenCalledWith(getGroupChildrenPath(GROUP_ID));
  expect(result).toEqual(response);
});

test("detects the group children error statuses", () => {
  expect(getChildModifierGroupsErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getChildModifierGroupsErrorStatus(new Error("boom"))).toBeNull();
});

test("posts an attach child body to the group's children endpoint", async () => {
  const response = { nesting };
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await attachChildModifierGroup(GROUP_ID, {
    childGroupId: CHILD_GROUP_ID,
  });

  expect(api.post).toHaveBeenCalledWith(getGroupChildrenPath(GROUP_ID), {
    childGroupId: CHILD_GROUP_ID,
  });
  expect(result).toEqual(response);
});

test("rejects an attach body without a uuid before sending the request", async () => {
  await expect(
    attachChildModifierGroup(GROUP_ID, { childGroupId: "not-a-uuid" })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("detects the attach child error statuses", () => {
  expect(getAttachChildModifierGroupErrorStatus(axiosErrorWithStatus(409))).toBe(
    409
  );
  expect(getAttachChildModifierGroupErrorStatus(axiosErrorWithStatus(404))).toBe(
    404
  );
  expect(getAttachChildModifierGroupErrorStatus(new Error("boom"))).toBeNull();
});

test("deletes a nesting edge scoped to both groups", async () => {
  const response = { nesting };
  api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await detachChildModifierGroup(GROUP_ID, CHILD_GROUP_ID);

  expect(api.delete).toHaveBeenCalledWith(
    `${getGroupChildrenPath(GROUP_ID)}/${CHILD_GROUP_ID}`
  );
  expect(result).toEqual(response);
});

test("detects the detach child error statuses", () => {
  expect(getDetachChildModifierGroupErrorStatus(axiosErrorWithStatus(404))).toBe(
    404
  );
  expect(getDetachChildModifierGroupErrorStatus(new Error("boom"))).toBeNull();
});
