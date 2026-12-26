import { describe, expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn(), put: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  CATALOG_ITEMS_PATH,
  archiveMenuItem,
  attachModifierGroup,
  createAvailabilityWindow,
  createItemVariant,
  createMenuItem,
  deleteAvailabilityWindow,
  deleteItemVariant,
  deleteMenuItemImage,
  detachModifierGroup,
  getArchiveMenuItemErrorStatus,
  getAttachModifierGroupErrorStatus,
  getAvailabilityWindows,
  getAvailabilityWindowsErrorStatus,
  getCreateAvailabilityWindowErrorStatus,
  getCreateItemVariantErrorStatus,
  getCreateMenuItemErrorStatus,
  getDeleteAvailabilityWindowErrorStatus,
  getDeleteItemVariantErrorStatus,
  getDeleteMenuItemImageErrorStatus,
  getDetachModifierGroupErrorStatus,
  getItemModifierGroups,
  getItemModifierGroupsErrorStatus,
  getItemVariants,
  getItemVariantsErrorStatus,
  getMenuItemById,
  getMenuItems,
  getMenuItemsErrorStatus,
  getRestockMenuItemErrorStatus,
  getSetSoldOutErrorStatus,
  getUpdateItemVariantErrorStatus,
  getUpdateMenuItemErrorStatus,
  getUpdateMenuItemImageErrorStatus,
  restockMenuItem,
  setSoldOut,
  updateItemVariant,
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

describe("deleteMenuItemImage", () => {
  test("deletes the item image endpoint and parses the response", async () => {
    const response = { item: { ...item, image: null }, previousImage: "x.png" };
    api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await deleteMenuItemImage(ITEM_ID);

    expect(api.delete).toHaveBeenCalledTimes(1);
    expect(api.delete).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/image`
    );
    expect(result).toEqual(response);
  });

  test("detects the image delete error statuses", () => {
    // The delete route has no 400 (an item without an image is a no-op).
    expect(getDeleteMenuItemImageErrorStatus(axiosErrorWithStatus(400))).toBeNull();
    expect(getDeleteMenuItemImageErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getDeleteMenuItemImageErrorStatus(new Error("boom"))).toBeNull();
  });
});

const VARIANT_ID = "c1a7e2d0-0000-4000-8000-000000000001";
const GROUP_ID = "d2b8f3e1-0000-4000-8000-000000000002";
const WINDOW_ID = "e3c9a4f2-0000-4000-8000-000000000003";

const variant = {
  id: VARIANT_ID,
  menuItemId: ITEM_ID,
  name: "اندازه بزرگ",
  priceDelta: 50000,
  isDefault: false,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const attachment = {
  id: "f4d0b5a3-0000-4000-8000-000000000004",
  menuItemId: ITEM_ID,
  modifierGroupId: GROUP_ID,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const group = {
  id: GROUP_ID,
  workspaceId: WORKSPACE_ID,
  name: "سس‌ها",
  minSelects: 0,
  maxSelects: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const windowRow = {
  id: WINDOW_ID,
  menuItemId: ITEM_ID,
  daysOfWeek: [0, 5],
  startTime: "09:00",
  endTime: "23:00",
  effectiveFrom: null,
  effectiveUntil: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("getItemVariants", () => {
  test("gets the item's variants and parses the response", async () => {
    const response = { variants: [variant] };
    api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await getItemVariants(ITEM_ID);

    expect(api.get).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/variants`
    );
    expect(result).toEqual(response);
  });

  test("detects the list error statuses", () => {
    expect(getItemVariantsErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getItemVariantsErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("createItemVariant", () => {
  test("posts the item's variants endpoint and parses the response", async () => {
    const response = { variant };
    api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const body = { name: "اندازه بزرگ", priceDelta: 50000 };

    const result = await createItemVariant(ITEM_ID, body);

    expect(api.post).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/variants`,
      body
    );
    expect(result).toEqual(response);
  });

  test("rejects invalid input before sending the request", async () => {
    await expect(
      createItemVariant(ITEM_ID, { name: "", priceDelta: 0 })
    ).rejects.toThrow();
    await expect(
      createItemVariant(ITEM_ID, { name: "ب", priceDelta: 1.5 })
    ).rejects.toThrow();

    expect(api.post).not.toHaveBeenCalled();
  });

  test("detects the create error statuses", () => {
    expect(getCreateItemVariantErrorStatus(axiosErrorWithStatus(409))).toBe(409);
    expect(getCreateItemVariantErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("updateItemVariant", () => {
  test("patches the variant and returns the parsed response", async () => {
    const response = { variant: { ...variant, isDefault: true } };
    api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await updateItemVariant(ITEM_ID, VARIANT_ID, {
      isDefault: true,
    });

    expect(api.patch).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/variants/${VARIANT_ID}`,
      { isDefault: true }
    );
    expect(result).toEqual(response);
  });

  test("detects the update error statuses", () => {
    expect(getUpdateItemVariantErrorStatus(axiosErrorWithStatus(409))).toBe(409);
    expect(getUpdateItemVariantErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("deleteItemVariant", () => {
  test("deletes the variant and returns the removed row", async () => {
    const response = { variant };
    api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await deleteItemVariant(ITEM_ID, VARIANT_ID);

    expect(api.delete).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/variants/${VARIANT_ID}`
    );
    expect(result).toEqual(response);
  });

  test("detects the delete error statuses", () => {
    expect(getDeleteItemVariantErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getDeleteItemVariantErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("getItemModifierGroups", () => {
  test("gets the item's attachments with their groups and parses the response", async () => {
    const response = { attachments: [{ attachment, group }] };
    api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await getItemModifierGroups(ITEM_ID);

    expect(api.get).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/modifier-groups`
    );
    expect(result).toEqual(response);
  });

  test("detects the list error statuses", () => {
    expect(getItemModifierGroupsErrorStatus(axiosErrorWithStatus(403))).toBe(403);
    expect(getItemModifierGroupsErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("attachModifierGroup", () => {
  test("posts the attachment body and parses the response", async () => {
    const response = { attachment };
    api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await attachModifierGroup(ITEM_ID, {
      modifierGroupId: GROUP_ID,
    });

    expect(api.post).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/modifier-groups`,
      { modifierGroupId: GROUP_ID }
    );
    expect(result).toEqual(response);
  });

  test("rejects a non-uuid group id before sending the request", async () => {
    await expect(
      attachModifierGroup(ITEM_ID, { modifierGroupId: "not-a-uuid" })
    ).rejects.toThrow();

    expect(api.post).not.toHaveBeenCalled();
  });

  test("detects the attach error statuses", () => {
    expect(getAttachModifierGroupErrorStatus(axiosErrorWithStatus(409))).toBe(409);
    expect(getAttachModifierGroupErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("detachModifierGroup", () => {
  test("deletes the attachment edge and returns the removed edge", async () => {
    const response = { attachment };
    api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await detachModifierGroup(ITEM_ID, GROUP_ID);

    expect(api.delete).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/modifier-groups/${GROUP_ID}`
    );
    expect(result).toEqual(response);
  });

  test("detects the detach error statuses", () => {
    expect(getDetachModifierGroupErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getDetachModifierGroupErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("getAvailabilityWindows", () => {
  test("gets the item's windows and parses the response", async () => {
    const response = { windows: [windowRow] };
    api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await getAvailabilityWindows(ITEM_ID);

    expect(api.get).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/availability`
    );
    expect(result).toEqual(response);
  });

  test("detects the list error statuses", () => {
    expect(getAvailabilityWindowsErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getAvailabilityWindowsErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("createAvailabilityWindow", () => {
  test("posts the window body and parses the response", async () => {
    const response = { window: windowRow };
    api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const body = {
      daysOfWeek: [0, 5],
      startTime: "09:00",
      endTime: "23:00",
      effectiveFrom: null,
      effectiveUntil: null,
    };

    const result = await createAvailabilityWindow(ITEM_ID, body);

    expect(api.post).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/availability`,
      body
    );
    expect(result).toEqual(response);
  });

  test("rejects an empty day list, a malformed time, or a malformed date before sending the request", async () => {
    await expect(
      createAvailabilityWindow(ITEM_ID, {
        daysOfWeek: [],
        startTime: "09:00",
        endTime: "23:00",
      })
    ).rejects.toThrow();
    await expect(
      createAvailabilityWindow(ITEM_ID, {
        daysOfWeek: [0],
        startTime: "9:00",
        endTime: "23:00",
      })
    ).rejects.toThrow();
    await expect(
      createAvailabilityWindow(ITEM_ID, {
        daysOfWeek: [0],
        startTime: "09:00",
        endTime: "23:00",
        effectiveFrom: "2026/03/01",
      })
    ).rejects.toThrow();

    expect(api.post).not.toHaveBeenCalled();
  });

  test("detects the create error statuses", () => {
    expect(getCreateAvailabilityWindowErrorStatus(axiosErrorWithStatus(400))).toBe(400);
    expect(getCreateAvailabilityWindowErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("deleteAvailabilityWindow", () => {
  test("deletes the window and returns the removed row", async () => {
    const response = { window: windowRow };
    api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await deleteAvailabilityWindow(ITEM_ID, WINDOW_ID);

    expect(api.delete).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/availability/${WINDOW_ID}`
    );
    expect(result).toEqual(response);
  });

  test("detects the delete error statuses", () => {
    expect(getDeleteAvailabilityWindowErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getDeleteAvailabilityWindowErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("setSoldOut", () => {
  test("posts the sold-out body (with an optional expiry) and parses the response", async () => {
    const response = { item: { ...item, isSoldOut: true } };
    api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const until = "2026-12-31T23:59:00.000Z";
    const result = await setSoldOut(ITEM_ID, { until });

    expect(api.post).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/sold-out`,
      { until }
    );
    expect(result).toEqual(response);

    api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);
    await setSoldOut(ITEM_ID, {});

    expect(api.post).toHaveBeenLastCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/sold-out`,
      {}
    );
  });

  test("detects the sold-out error statuses", () => {
    expect(getSetSoldOutErrorStatus(axiosErrorWithStatus(400))).toBe(400);
    expect(getSetSoldOutErrorStatus(new Error("boom"))).toBeNull();
  });
});

describe("restockMenuItem", () => {
  test("deletes the sold-out state and parses the response", async () => {
    const response = { item: { ...item, isSoldOut: false } };
    api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

    const result = await restockMenuItem(ITEM_ID);

    expect(api.delete).toHaveBeenCalledWith(
      `${CATALOG_ITEMS_PATH}/${ITEM_ID}/sold-out`
    );
    expect(result).toEqual(response);
  });

  test("detects the restock error statuses", () => {
    expect(getRestockMenuItemErrorStatus(axiosErrorWithStatus(404))).toBe(404);
    expect(getRestockMenuItemErrorStatus(new Error("boom"))).toBeNull();
  });
});
