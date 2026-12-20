import { isAxiosError } from "axios";

import {
  createMenuItemBodySchema,
  itemImageFileSchema,
  itemImageResponseSchema,
  itemResponseSchema,
  itemsResponseSchema,
  listItemsQuerySchema,
  updateMenuItemBodySchema,
} from "../schemas/catalog-item-schema";
import type {
  CreateMenuItemBody,
  ListItemsQuery,
  UpdateMenuItemBody,
} from "../schemas/catalog-item-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped catalog menu items. Every call carries the tenant headers
 * injected by the axios interceptor (x-organization-id / x-workspace-id from
 * the active workspace) — no explicit ids are sent or needed.
 */
const CATALOG_ITEMS_PATH = "/v1/workspace/catalog/items";

type GetMenuItemsResponse = ApiJsonResponse<"getMenuItems">;
type GetMenuItemResponse = ApiJsonResponse<"getMenuItemById">;
type CreateMenuItemResponse = ApiJsonResponse<"createMenuItem", 201>;
type UpdateMenuItemResponse = ApiJsonResponse<"updateMenuItem">;
type ArchiveMenuItemResponse = ApiJsonResponse<"archiveMenuItem">;
type UpdateMenuItemImageResponse = ApiJsonResponse<"updateMenuItemImage">;

type GetMenuItemsErrorStatus = 400 | 401 | 403;
type CreateMenuItemErrorStatus = 400 | 401 | 403 | 404;
type UpdateMenuItemErrorStatus = 400 | 401 | 403 | 404;
type ArchiveMenuItemErrorStatus = 400 | 401 | 403 | 404;
type UpdateMenuItemImageErrorStatus = 400 | 401 | 403 | 404;

function getAxiosErrorStatus(
  error: unknown,
  statuses: readonly number[],
): number | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status !== undefined && statuses.includes(status)) return status;

  return null;
}

/**
 * The engine's list read: a page of the workspace's items, position first,
 * with the unpaginated match count as `total`.
 */
async function getMenuItems(
  query: ListItemsQuery = {},
): Promise<GetMenuItemsResponse> {
  const params = listItemsQuerySchema.parse(query);

  const searchParams: Record<string, string> = {};

  if (params.categoryId !== undefined) {
    searchParams.categoryId = params.categoryId;
  }

  if (params.active !== undefined) searchParams.active = params.active;

  if (params.q !== undefined) searchParams.q = params.q;

  if (params.limit !== undefined) searchParams.limit = String(params.limit);

  if (params.offset !== undefined) searchParams.offset = String(params.offset);

  const { data } = await api.get(CATALOG_ITEMS_PATH, {
    params: searchParams,
  });

  return itemsResponseSchema.parse(data);
}

async function getMenuItemById(
  itemId: string,
): Promise<GetMenuItemResponse> {
  const { data } = await api.get(`${CATALOG_ITEMS_PATH}/${itemId}`);

  return itemResponseSchema.parse(data);
}

async function createMenuItem(
  input: CreateMenuItemBody,
): Promise<CreateMenuItemResponse> {
  const body = createMenuItemBodySchema.parse(input);

  const { data } = await api.post(CATALOG_ITEMS_PATH, body);

  return itemResponseSchema.parse(data);
}

async function updateMenuItem(
  itemId: string,
  input: UpdateMenuItemBody,
): Promise<UpdateMenuItemResponse> {
  const body = updateMenuItemBodySchema.parse(input);

  const { data } = await api.patch(`${CATALOG_ITEMS_PATH}/${itemId}`, body);

  return itemResponseSchema.parse(data);
}

/**
 * Archive (soft delete) — rows stay referenceable by future orders; restore
 * is `updateMenuItem(itemId, { isActive: true })`.
 */
async function archiveMenuItem(
  itemId: string,
): Promise<ArchiveMenuItemResponse> {
  const { data } = await api.delete(`${CATALOG_ITEMS_PATH}/${itemId}`);

  return itemResponseSchema.parse(data);
}

/**
 * Multipart image upload (png, jpeg, or webp, up to 2 MB). The file is
 * validated client-side so an unsupported file never leaves the browser.
 */
async function updateMenuItemImage(
  itemId: string,
  file: File,
): Promise<UpdateMenuItemImageResponse> {
  itemImageFileSchema.parse(file);

  const formData = new FormData();
  formData.append("image", file);

  const { data } = await api.put(
    `${CATALOG_ITEMS_PATH}/${itemId}/image`,
    formData,
  );

  return itemImageResponseSchema.parse(data);
}

function getMenuItemsErrorStatus(error: unknown): GetMenuItemsErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403]) as
    | GetMenuItemsErrorStatus
    | null;
}

function getCreateMenuItemErrorStatus(
  error: unknown,
): CreateMenuItemErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | CreateMenuItemErrorStatus
    | null;
}

function getUpdateMenuItemErrorStatus(
  error: unknown,
): UpdateMenuItemErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | UpdateMenuItemErrorStatus
    | null;
}

function getArchiveMenuItemErrorStatus(
  error: unknown,
): ArchiveMenuItemErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | ArchiveMenuItemErrorStatus
    | null;
}

function getUpdateMenuItemImageErrorStatus(
  error: unknown,
): UpdateMenuItemImageErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | UpdateMenuItemImageErrorStatus
    | null;
}

export type {
  ArchiveMenuItemErrorStatus,
  ArchiveMenuItemResponse,
  CreateMenuItemErrorStatus,
  CreateMenuItemResponse,
  GetMenuItemResponse,
  GetMenuItemsErrorStatus,
  GetMenuItemsResponse,
  UpdateMenuItemErrorStatus,
  UpdateMenuItemImageErrorStatus,
  UpdateMenuItemImageResponse,
  UpdateMenuItemResponse,
};
export {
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
};
