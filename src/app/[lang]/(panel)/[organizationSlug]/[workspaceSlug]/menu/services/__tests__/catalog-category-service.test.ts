import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  CATALOG_CATEGORIES_PATH,
  archiveCategory,
  createCategory,
  getArchiveCategoryErrorStatus,
  getCategories,
  getCategoriesErrorStatus,
  getCreateCategoryErrorStatus,
  getReorderCategoriesErrorStatus,
  getUpdateCategoryErrorStatus,
  reorderCategories,
  updateCategory,
} from "../catalog-category-service";

const WORKSPACE_ID = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const CATEGORY_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const OTHER_CATEGORY_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

const category = {
  id: CATEGORY_ID,
  workspaceId: WORKSPACE_ID,
  name: "پیش‌غذا",
  description: null,
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const archivedCategory = {
  ...category,
  id: OTHER_CATEGORY_ID,
  name: "نوشیدنی",
  position: 1,
  isActive: false,
};

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

test("gets the engine categories endpoint and returns the parsed response", async () => {
  const response = { categories: [category, archivedCategory] };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getCategories();

  expect(api.get).toHaveBeenCalledWith(CATALOG_CATEGORIES_PATH);
  expect(result).toEqual(response);
});

test("rejects when the categories list response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { categories: [{}] } });

  await expect(getCategories()).rejects.toThrow();
});

test("detects the categories list error statuses", () => {
  expect(getCategoriesErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getCategoriesErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getCategoriesErrorStatus(new Error("boom"))).toBeNull();
  expect(getCategoriesErrorStatus({ response: { status: 403 } })).toBeNull();
});

test("posts the engine categories endpoint and returns the parsed response", async () => {
  const response = { category };
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await createCategory({ name: "پیش‌غذا", description: null });

  expect(api.post).toHaveBeenCalledWith(CATALOG_CATEGORIES_PATH, {
    name: "پیش‌غذا",
    description: null,
  });
  expect(result).toEqual(response);
});

test("rejects invalid create category input before sending the request", async () => {
  await expect(createCategory({ name: "" })).rejects.toThrow();
  await expect(
    createCategory({ name: "ا".repeat(101) })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("detects the create category error statuses", () => {
  expect(getCreateCategoryErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getCreateCategoryErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getCreateCategoryErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getCreateCategoryErrorStatus(new Error("boom"))).toBeNull();
});

test("patches a category and returns the parsed response", async () => {
  const response = { category: { ...category, name: "پیش‌غذاهای گرم" } };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await updateCategory(CATEGORY_ID, { name: "پیش‌غذاهای گرم" });

  expect(api.patch).toHaveBeenCalledWith(
    `${CATALOG_CATEGORIES_PATH}/${CATEGORY_ID}`,
    { name: "پیش‌غذاهای گرم" }
  );
  expect(result).toEqual(response);
});

test("detects the update category error statuses", () => {
  expect(getUpdateCategoryErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getUpdateCategoryErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateCategoryErrorStatus(new Error("boom"))).toBeNull();
});

test("deletes (archives) a category and returns the parsed response", async () => {
  const response = { category: { ...category, isActive: false } };
  api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await archiveCategory(CATEGORY_ID);

  expect(api.delete).toHaveBeenCalledWith(
    `${CATALOG_CATEGORIES_PATH}/${CATEGORY_ID}`
  );
  expect(result).toEqual(response);
});

test("detects the archive category error statuses", () => {
  expect(getArchiveCategoryErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getArchiveCategoryErrorStatus(axiosErrorWithStatus(409))).toBeNull();
  expect(getArchiveCategoryErrorStatus(new Error("boom"))).toBeNull();
});

test("reorders categories against the reorder endpoint and returns the parsed response", async () => {
  const response = { categories: [archivedCategory, category] };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const categoryIds = [OTHER_CATEGORY_ID, CATEGORY_ID];
  const result = await reorderCategories({ categoryIds });

  expect(api.patch).toHaveBeenCalledWith(
    `${CATALOG_CATEGORIES_PATH}/reorder`,
    { categoryIds }
  );
  expect(result).toEqual(response);
});

test("rejects a reorder body with invalid ids before sending the request", async () => {
  await expect(
    reorderCategories({ categoryIds: ["not-a-uuid"] })
  ).rejects.toThrow();

  expect(api.patch).not.toHaveBeenCalled();
});

test("passes duplicate ids through to the engine (stale order is a 409)", async () => {
  api.patch.mockResolvedValueOnce({ data: { categories: [] } } as AxiosResponse);

  await reorderCategories({ categoryIds: [CATEGORY_ID, CATEGORY_ID] });

  expect(api.patch).toHaveBeenCalledWith(
    `${CATALOG_CATEGORIES_PATH}/reorder`,
    { categoryIds: [CATEGORY_ID, CATEGORY_ID] }
  );
});

test("detects the reorder categories error statuses", () => {
  expect(getReorderCategoriesErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getReorderCategoriesErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getReorderCategoriesErrorStatus(new Error("boom"))).toBeNull();
});
