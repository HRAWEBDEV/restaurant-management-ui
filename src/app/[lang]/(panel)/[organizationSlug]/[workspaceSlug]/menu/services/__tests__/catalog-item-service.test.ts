import { describe, expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn(), put: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  CATALOG_ITEMS_PATH,
  archiveMenuItem,
  createMenuItem,
  getArchiveMenuItemErrorStatus,
  getCreateMenuItemErrorStatus,
  getMenuItemById,
  getMenuItems,
  getMenuItemsErrorStatus,
  getUpdateMenuItemErrorStatus,
  getUpdateMenuItemImageErrorStatus,
  updateMenuItem,
  updateMenuItemImage,
} from "../catalog-item-service";

const WORKSPACE_ID = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const ITEM_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const CATEGORY_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

const item = {
  id: ITEM_ID,
  workspaceId: WORKSPACE_ID,
  categoryId: CATEGORY_ID,
  name: "چلوکباب",
  description: null,
  image: null,
  basePrice: 125000,
  taxClassId: null,
  stationId: null,
  isActive: true,
  isSoldOut: false,
  soldOutUntil: null,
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

describe("getMenuItems", () => {
  test("gets the engine items endpoint with the server filters and parses the response", async () => {
    const response = { items: [item], total: 1 };
    api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const query = {
      categoryId: CATEGORY_ID,
      active: "true" as const,
      q: "چلو",
      limit: 50,
      offset: 50,
    };
    const result = await getMenuItems(query);

    expect(api.get).toHaveBeenCalledWith(CATALOG_ITEMS_PATH, {
      params: {
        categoryId: CATEGORY_ID,
        active: "true",
        q: "چلو",
        limit: "50",
        offset: "50",
      },
    });
    expect(result).toEqual(response);
  });

  test("omits unset filters and defaults to no params", async () => {
    api.get.mockResolvedValueOnce({ data: { items: [], total: 0 } } as AxiosResponse);

    await getMenuItems();

    expect(api.get).toHaveBeenCalledWith(CATALOG_ITEMS_PATH, {
      params: {},
    });
  });

  test("rejects an invalid filter before sending the request", async () => {
    await expect(getMenuItems({ limit: 101 })).rejects.toThrow();
    await expect(
      getMenuItems({ categoryId: "not-a-uuid" })
    ).rejects.toThrow();

    expect(api.get).not.toHaveBeenCalled();
  });

  test("rejects when the response does not match the engine schema", async () => {
    api.get.mockResolvedValueOnce({ data: { items: [{}] } } as AxiosResponse);

    await expect(getMenuItems()).rejects.toThrow();
  });

  test("detects the list error statuses", () => {
    expect(getMenuItemsErrorStatus(axiosErrorWithStatus(403))).toBe(403);
    expect(getMenuItemsErrorStatus(axiosErrorWithStatus(400))).toBe(400);
    expect(getMenuItemsErrorStatus(new Error("boom"))).toBeNull();
    expect(getMenuItemsErrorStatus({ response: { status: 403 } })).toBeNull();
  });
});

describe("createMenuItem", () => {
  test("posts the engine items endpoint and returns the parsed response", async () => {
    const response = { item };
    api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const body = {
      name: "چلوکباب",
      description: null,
      categoryId: CATEGORY_ID,
      basePrice: 125000,
      taxClassId: null,
      stationId: null,
    };
    const result = await createMenuItem(body);

    expect(api.post).toHaveBeenCalledWith(CATALOG_ITEMS_PATH, body);
    expect(result).toEqual(response);
  });

  test("rejects invalid input before sending the request", async () => {
    await expect(
      createMenuItem({ name: "", basePrice: 100 })
    ).rejects.toThrow();
    await expect(
      createMenuItem({ name: "ا".repeat(101), basePrice: 100 })
    ).rejects.toThrow();
    await expect(
      createMenuItem({ name: "چلوکباب", basePrice: -1 })
    ).rejects.toThrow();

    expect(api.post).not.toHaveBeenCalled();
  });

  test("detects the create error statuses", () => {
    expect(getCreateMenuItemErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getCreateMenuItemErrorStatus(axiosErrorWithStatus(403))).toBe(403);
    expect(getCreateMenuItemErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("updateMenuItem", () => {
  test("patches an item and returns the parsed response", async () => {
    const response = { item: { ...item, name: "چلوکباب سلطانی" } };
    api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await updateMenuItem(ITEM_ID, {
      name: "چلوکباب سلطانی",
    });

    expect(api.patch).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}`,
      { name: "چلوکباب سلطانی" }
    );
    expect(result).toEqual(response);
  });

  test("detects the update error statuses", () => {
    expect(getUpdateMenuItemErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getUpdateMenuItemErrorStatus(axiosErrorWithStatus(400))).toBe(400);
    expect(getUpdateMenuItemErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("getMenuItemById", () => {
  test("gets a single item and parses the response", async () => {
    const response = { item };
    api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await getMenuItemById(ITEM_ID);

    expect(api.get).toHaveBeenCalledWith(`${CATALOG_ITEMS_PATH}/${ITEM_ID}`);
    expect(result).toEqual(response);
  });
});

describe("archiveMenuItem", () => {
  test("deletes (archives) an item and returns the parsed response", async () => {
    const response = { item: { ...item, isActive: false } };
    api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await archiveMenuItem(ITEM_ID);

    expect(api.delete).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}`
    );
    expect(result).toEqual(response);
  });

  test("detects the archive error statuses", () => {
    expect(getArchiveMenuItemErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getArchiveMenuItemErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("updateMenuItemImage", () => {
  test("puts a multipart form with the image file", async () => {
    const response = { item, previousImage: null };
    api.put.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const file = new File(["x"], "a.png", { type: "image/png" });

    const result = await updateMenuItemImage(ITEM_ID, file);

    expect(api.put).toHaveBeenCalledTimes(1);

    const [path, formData] = vi.mocked(api.put).mock.calls[0];

    expect(path).toBe(`${CATALOG_ITEMS_PATH}/${ITEM_ID}/image`);
    expect(formData).toBeInstanceOf(FormData);
    expect((formData as FormData).get("image")).toBe(file);

    expect(result).toEqual(response);
  });

  test("rejects an unsupported file before sending the request", async () => {
    const file = new File(["x"], "a.gif", { type: "image/gif" });

    await expect(updateMenuItemImage(ITEM_ID, file)).rejects.toThrow();

    expect(api.put).not.toHaveBeenCalled();
  });

  test("detects the image update error statuses", () => {
    expect(getUpdateMenuItemImageErrorStatus(axiosErrorWithStatus(400))).toBe(400);
    expect(getUpdateMenuItemImageErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getUpdateMenuItemImageErrorStatus(new Error("boom"))).toBeNull();
  });
});
