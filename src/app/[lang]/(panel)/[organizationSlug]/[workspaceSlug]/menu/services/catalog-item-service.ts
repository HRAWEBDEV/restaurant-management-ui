import { isAxiosError } from "axios";

import {
  attachModifierGroupBodySchema,
  availabilityWindowResponseSchema,
  availabilityWindowsResponseSchema,
  createAvailabilityWindowBodySchema,
  createItemVariantBodySchema,
  createMenuItemBodySchema,
  itemImageFileSchema,
  itemImageResponseSchema,
  itemModifierAttachmentResponseSchema,
  itemModifierGroupsResponseSchema,
  itemResponseSchema,
  itemsResponseSchema,
  listItemsQuerySchema,
  setSoldOutBodySchema,
  updateItemVariantBodySchema,
  updateMenuItemBodySchema,
  variantResponseSchema,
  variantsResponseSchema,
} from "../schemas/catalog-item-schema";
import type {
  AttachModifierGroupBody,
  CreateAvailabilityWindowBody,
  CreateItemVariantBody,
  CreateMenuItemBody,
  ListItemsQuery,
  SetSoldOutBody,
  UpdateItemVariantBody,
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
type DeleteMenuItemImageResponse = ApiJsonResponse<"deleteMenuItemImage">;

type GetItemVariantsResponse = ApiJsonResponse<"getItemVariants">;
type CreateItemVariantResponse = ApiJsonResponse<"createItemVariant", 201>;
type UpdateItemVariantResponse = ApiJsonResponse<"updateItemVariant">;
type DeleteItemVariantResponse = ApiJsonResponse<"deleteItemVariant">;

type GetItemModifierGroupsResponse = ApiJsonResponse<"getItemModifierGroups">;
type AttachModifierGroupResponse = ApiJsonResponse<"attachModifierGroup", 201>;
type DetachModifierGroupResponse = ApiJsonResponse<"detachModifierGroup">;

type GetAvailabilityWindowsResponse = ApiJsonResponse<"getAvailabilityWindows">;
type CreateAvailabilityWindowResponse = ApiJsonResponse<
  "createAvailabilityWindow",
  201
>;
type DeleteAvailabilityWindowResponse = ApiJsonResponse<
  "deleteAvailabilityWindow"
>;

type SetSoldOutResponse = ApiJsonResponse<"setSoldOut">;
type RestockMenuItemResponse = ApiJsonResponse<"restockMenuItem">;

type GetMenuItemsErrorStatus = 400 | 401 | 403;
type CreateMenuItemErrorStatus = 400 | 401 | 403 | 404;
type UpdateMenuItemErrorStatus = 400 | 401 | 403 | 404;
type ArchiveMenuItemErrorStatus = 400 | 401 | 403 | 404;
type UpdateMenuItemImageErrorStatus = 400 | 401 | 403 | 404;
type DeleteMenuItemImageErrorStatus = 401 | 403 | 404;

type GetItemVariantsErrorStatus = 400 | 401 | 403 | 404;
type CreateItemVariantErrorStatus = 400 | 401 | 403 | 404 | 409;
type UpdateItemVariantErrorStatus = 400 | 401 | 403 | 404 | 409;
type DeleteItemVariantErrorStatus = 400 | 401 | 403 | 404;

type GetItemModifierGroupsErrorStatus = 400 | 401 | 403 | 404;
type AttachModifierGroupErrorStatus = 400 | 401 | 403 | 404 | 409;
type DetachModifierGroupErrorStatus = 400 | 401 | 403 | 404;

type GetAvailabilityWindowsErrorStatus = 400 | 401 | 403 | 404;
type CreateAvailabilityWindowErrorStatus = 400 | 401 | 403 | 404;
type DeleteAvailabilityWindowErrorStatus = 400 | 401 | 403 | 404;

type SetSoldOutErrorStatus = 400 | 401 | 403 | 404;
type RestockMenuItemErrorStatus = 400 | 401 | 403 | 404;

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

/**
 * Clears the item's image and deletes the stored file. Deleting an item
 * without an image is a no-op that still returns the row (no 400 exists).
 */
async function deleteMenuItemImage(
  itemId: string,
): Promise<DeleteMenuItemImageResponse> {
  const { data } = await api.delete(
    `${CATALOG_ITEMS_PATH}/${itemId}/image`,
  );

  return itemImageResponseSchema.parse(data);
}

/* ------------------------------------------------------------------ */
/* Item-scoped sub-resources: variants, modifier groups, availability, */
/* and the 86 (sold-out) switch.                                       */
/* ------------------------------------------------------------------ */

/** Path builders shared with the react-query cache keys. */
function getItemVariantsPath(itemId: string): string {
  return `${CATALOG_ITEMS_PATH}/${itemId}/variants`;
}

function getItemModifierGroupsPath(itemId: string): string {
  return `${CATALOG_ITEMS_PATH}/${itemId}/modifier-groups`;
}

function getItemAvailabilityPath(itemId: string): string {
  return `${CATALOG_ITEMS_PATH}/${itemId}/availability`;
}

function getItemSoldOutPath(itemId: string): string {
  return `${CATALOG_ITEMS_PATH}/${itemId}/sold-out`;
}

async function getItemVariants(
  itemId: string,
): Promise<GetItemVariantsResponse> {
  const { data } = await api.get(getItemVariantsPath(itemId));

  return variantsResponseSchema.parse(data);
}

async function createItemVariant(
  itemId: string,
  input: CreateItemVariantBody,
): Promise<CreateItemVariantResponse> {
  const body = createItemVariantBodySchema.parse(input);

  const { data } = await api.post(getItemVariantsPath(itemId), body);

  return variantResponseSchema.parse(data);
}

/**
 * Setting `isDefault: true` moves the default flag (the engine unsets it on
 * the previous default); unsetting it on the current default is a 409.
 */
async function updateItemVariant(
  itemId: string,
  variantId: string,
  input: UpdateItemVariantBody,
): Promise<UpdateItemVariantResponse> {
  const body = updateItemVariantBodySchema.parse(input);

  const { data } = await api.patch(
    `${getItemVariantsPath(itemId)}/${variantId}`,
    body,
  );

  return variantResponseSchema.parse(data);
}

/** Variants hard-delete (no archive endpoint exists for them). */
async function deleteItemVariant(
  itemId: string,
  variantId: string,
): Promise<DeleteItemVariantResponse> {
  const { data } = await api.delete(
    `${getItemVariantsPath(itemId)}/${variantId}`,
  );

  return variantResponseSchema.parse(data);
}

async function getItemModifierGroups(
  itemId: string,
): Promise<GetItemModifierGroupsResponse> {
  const { data } = await api.get(getItemModifierGroupsPath(itemId));

  return itemModifierGroupsResponseSchema.parse(data);
}

async function attachModifierGroup(
  itemId: string,
  input: AttachModifierGroupBody,
): Promise<AttachModifierGroupResponse> {
  const body = attachModifierGroupBodySchema.parse(input);

  const { data } = await api.post(getItemModifierGroupsPath(itemId), body);

  return itemModifierAttachmentResponseSchema.parse(data);
}

async function detachModifierGroup(
  itemId: string,
  groupId: string,
): Promise<DetachModifierGroupResponse> {
  const { data } = await api.delete(
    `${getItemModifierGroupsPath(itemId)}/${groupId}`,
  );

  return itemModifierAttachmentResponseSchema.parse(data);
}

async function getAvailabilityWindows(
  itemId: string,
): Promise<GetAvailabilityWindowsResponse> {
  const { data } = await api.get(getItemAvailabilityPath(itemId));

  return availabilityWindowsResponseSchema.parse(data);
}

/**
 * Windows are immutable — there is no update endpoint; change a window by
 * deleting it and creating a new one. `end < start` is an overnight wrap
 * and legal; only a zero-length window (start === end) is rejected (400).
 */
async function createAvailabilityWindow(
  itemId: string,
  input: CreateAvailabilityWindowBody,
): Promise<CreateAvailabilityWindowResponse> {
  const body = createAvailabilityWindowBodySchema.parse(input);

  const { data } = await api.post(getItemAvailabilityPath(itemId), body);

  return availabilityWindowResponseSchema.parse(data);
}

async function deleteAvailabilityWindow(
  itemId: string,
  windowId: string,
): Promise<DeleteAvailabilityWindowResponse> {
  const { data } = await api.delete(
    `${getItemAvailabilityPath(itemId)}/${windowId}`,
  );

  return availabilityWindowResponseSchema.parse(data);
}

/** 86 the item; `until` is an ISO date-time (auto-expiry) or `null`/omitted. */
async function setSoldOut(
  itemId: string,
  input: SetSoldOutBody = {},
): Promise<SetSoldOutResponse> {
  const body = setSoldOutBodySchema.parse(input);

  const { data } = await api.post(getItemSoldOutPath(itemId), body);

  return itemResponseSchema.parse(data);
}

/** Clears the sold-out state (also drops a pending `soldOutUntil`). */
async function restockMenuItem(itemId: string): Promise<RestockMenuItemResponse> {
  const { data } = await api.delete(getItemSoldOutPath(itemId));

  return itemResponseSchema.parse(data);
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

function getDeleteMenuItemImageErrorStatus(
  error: unknown,
): DeleteMenuItemImageErrorStatus | null {
  return getAxiosErrorStatus(error, [401, 403, 404]) as
    | DeleteMenuItemImageErrorStatus
    | null;
}

function getItemVariantsErrorStatus(
  error: unknown,
): GetItemVariantsErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | GetItemVariantsErrorStatus
    | null;
}

function getCreateItemVariantErrorStatus(
  error: unknown,
): CreateItemVariantErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404, 409]) as
    | CreateItemVariantErrorStatus
    | null;
}

function getUpdateItemVariantErrorStatus(
  error: unknown,
): UpdateItemVariantErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404, 409]) as
    | UpdateItemVariantErrorStatus
    | null;
}

function getDeleteItemVariantErrorStatus(
  error: unknown,
): DeleteItemVariantErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | DeleteItemVariantErrorStatus
    | null;
}

function getItemModifierGroupsErrorStatus(
  error: unknown,
): GetItemModifierGroupsErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | GetItemModifierGroupsErrorStatus
    | null;
}

function getAttachModifierGroupErrorStatus(
  error: unknown,
): AttachModifierGroupErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404, 409]) as
    | AttachModifierGroupErrorStatus
    | null;
}

function getDetachModifierGroupErrorStatus(
  error: unknown,
): DetachModifierGroupErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | DetachModifierGroupErrorStatus
    | null;
}

function getAvailabilityWindowsErrorStatus(
  error: unknown,
): GetAvailabilityWindowsErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | GetAvailabilityWindowsErrorStatus
    | null;
}

function getCreateAvailabilityWindowErrorStatus(
  error: unknown,
): CreateAvailabilityWindowErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | CreateAvailabilityWindowErrorStatus
    | null;
}

function getDeleteAvailabilityWindowErrorStatus(
  error: unknown,
): DeleteAvailabilityWindowErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | DeleteAvailabilityWindowErrorStatus
    | null;
}

function getSetSoldOutErrorStatus(error: unknown): SetSoldOutErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | SetSoldOutErrorStatus
    | null;
}

function getRestockMenuItemErrorStatus(
  error: unknown,
): RestockMenuItemErrorStatus | null {
  return getAxiosErrorStatus(error, [400, 401, 403, 404]) as
    | RestockMenuItemErrorStatus
    | null;
}

export type {
  ArchiveMenuItemErrorStatus,
  ArchiveMenuItemResponse,
  AttachModifierGroupErrorStatus,
  AttachModifierGroupResponse,
  CreateAvailabilityWindowErrorStatus,
  CreateAvailabilityWindowResponse,
  CreateItemVariantErrorStatus,
  CreateItemVariantResponse,
  CreateMenuItemErrorStatus,
  CreateMenuItemResponse,
  DeleteAvailabilityWindowErrorStatus,
  DeleteAvailabilityWindowResponse,
  DeleteItemVariantErrorStatus,
  DeleteItemVariantResponse,
  DeleteMenuItemImageErrorStatus,
  DeleteMenuItemImageResponse,
  DetachModifierGroupErrorStatus,
  DetachModifierGroupResponse,
  GetAvailabilityWindowsErrorStatus,
  GetAvailabilityWindowsResponse,
  GetItemModifierGroupsErrorStatus,
  GetItemModifierGroupsResponse,
  GetItemVariantsErrorStatus,
  GetItemVariantsResponse,
  GetMenuItemResponse,
  GetMenuItemsErrorStatus,
  GetMenuItemsResponse,
  RestockMenuItemErrorStatus,
  RestockMenuItemResponse,
  SetSoldOutErrorStatus,
  SetSoldOutResponse,
  UpdateItemVariantErrorStatus,
  UpdateItemVariantResponse,
  UpdateMenuItemErrorStatus,
  UpdateMenuItemImageErrorStatus,
  UpdateMenuItemImageResponse,
  UpdateMenuItemResponse,
};
export {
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
  getItemAvailabilityPath,
  getItemModifierGroups,
  getItemModifierGroupsErrorStatus,
  getItemModifierGroupsPath,
  getItemSoldOutPath,
  getItemVariants,
  getItemVariantsErrorStatus,
  getItemVariantsPath,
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
};
