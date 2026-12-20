import { isAxiosError } from "axios";
import { z } from "zod";

import {
  catalogCategorySchema,
  createCategoryBodySchema,
  reorderCategoriesBodySchema,
  updateCategoryBodySchema,
} from "../schemas/catalog-category-schema";
import type {
  CreateCategoryBody,
  ReorderCategoriesBody,
  UpdateCategoryBody,
} from "../schemas/catalog-category-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped catalog categories. Every call carries the tenant headers
 * injected by the axios interceptor (x-organization-id / x-workspace-id from
 * the active workspace) — no explicit ids are sent or needed.
 */
const CATALOG_CATEGORIES_PATH = "/v1/workspace/catalog/categories";

const categoriesResponseSchema = z.object({
  categories: z.array(catalogCategorySchema),
});

const categoryResponseSchema = z.object({
  category: catalogCategorySchema.nullable(),
});

type GetCategoriesResponse = ApiJsonResponse<"getCategories">;
type CreateCategoryResponse = ApiJsonResponse<"createCategory", 201>;
type UpdateCategoryResponse = ApiJsonResponse<"updateCategory">;
type ArchiveCategoryResponse = ApiJsonResponse<"archiveCategory">;
type ReorderCategoriesResponse = ApiJsonResponse<"reorderCategories">;

type GetCategoriesErrorStatus = 401 | 403;

function getCategoriesErrorStatus(
  error: unknown
): GetCategoriesErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

async function getCategories(): Promise<GetCategoriesResponse> {
  const { data } = await api.get(CATALOG_CATEGORIES_PATH);

  return categoriesResponseSchema.parse(data);
}

type CreateCategoryErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreateCategoryErrorStatus(
  error: unknown
): CreateCategoryErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 409
  ) {
    return status;
  }

  return null;
}

async function createCategory(
  input: CreateCategoryBody
): Promise<CreateCategoryResponse> {
  const body = createCategoryBodySchema.parse(input);

  const { data } = await api.post(CATALOG_CATEGORIES_PATH, body);

  return categoryResponseSchema.parse(data);
}

type UpdateCategoryErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateCategoryErrorStatus(
  error: unknown
): UpdateCategoryErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 409
  ) {
    return status;
  }

  return null;
}

async function updateCategory(
  categoryId: string,
  input: UpdateCategoryBody
): Promise<UpdateCategoryResponse> {
  const body = updateCategoryBodySchema.parse(input);

  const { data } = await api.patch(
    `${CATALOG_CATEGORIES_PATH}/${categoryId}`,
    body
  );

  return categoryResponseSchema.parse(data);
}

type ArchiveCategoryErrorStatus = 400 | 401 | 403 | 404;

function getArchiveCategoryErrorStatus(
  error: unknown
): ArchiveCategoryErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return status;
  }

  return null;
}

async function archiveCategory(
  categoryId: string
): Promise<ArchiveCategoryResponse> {
  const { data } = await api.delete(`${CATALOG_CATEGORIES_PATH}/${categoryId}`);

  return categoryResponseSchema.parse(data);
}

type ReorderCategoriesErrorStatus = 400 | 401 | 403 | 409;

function getReorderCategoriesErrorStatus(
  error: unknown
): ReorderCategoriesErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 403 || status === 409) {
    return status;
  }

  return null;
}

/**
 * The engine validates the reorder body against the workspace's *current*
 * categories: every id exactly once, archived ones included. Callers must
 * always send the full ordered id list, never a filtered subset.
 */
async function reorderCategories(
  input: ReorderCategoriesBody
): Promise<ReorderCategoriesResponse> {
  const body = reorderCategoriesBodySchema.parse(input);

  const { data } = await api.patch(
    `${CATALOG_CATEGORIES_PATH}/reorder`,
    body
  );

  return categoriesResponseSchema.parse(data);
}

export type {
  ArchiveCategoryErrorStatus,
  ArchiveCategoryResponse,
  CreateCategoryErrorStatus,
  CreateCategoryResponse,
  GetCategoriesErrorStatus,
  GetCategoriesResponse,
  ReorderCategoriesErrorStatus,
  ReorderCategoriesResponse,
  UpdateCategoryErrorStatus,
  UpdateCategoryResponse,
};
export {
  CATALOG_CATEGORIES_PATH,
  archiveCategory,
  categoriesResponseSchema,
  categoryResponseSchema,
  createCategory,
  getArchiveCategoryErrorStatus,
  getCategories,
  getCategoriesErrorStatus,
  getCreateCategoryErrorStatus,
  getReorderCategoriesErrorStatus,
  getUpdateCategoryErrorStatus,
  reorderCategories,
  updateCategory,
};
