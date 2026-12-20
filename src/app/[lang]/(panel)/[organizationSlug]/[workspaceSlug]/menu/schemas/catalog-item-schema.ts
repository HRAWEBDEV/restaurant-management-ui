import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";
import { parseMinorUnits } from "@/lib/format-money";

/**
 * Mirrors the engine's menu item entity. The shape is the generated OpenAPI
 * response of the item operations; the zod schema stays as the runtime
 * validation layer for the services in this feature.
 */
const menuItemSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  categoryId: z.uuid().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  image: z.string().nullable(),
  /** Integer minor units of the workspace currency. */
  basePrice: z.number().int(),
  taxClassId: z.uuid().nullable(),
  stationId: z.uuid().nullable(),
  isActive: z.boolean(),
  isSoldOut: z.boolean(),
  soldOutUntil: z.string().nullable(),
  position: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const itemsResponseSchema = z.object({
  items: z.array(menuItemSchema),
  total: z.number().int().min(0),
});

const itemResponseSchema = z.object({
  item: menuItemSchema.nullable(),
});

/** The image upload additionally returns the replaced asset path. */
const itemImageResponseSchema = z.object({
  item: menuItemSchema.nullable(),
  previousImage: z.string().nullable(),
});

/** Query parameters of `getMenuItems`; the component passes camelCase values. */
const listItemsQuerySchema = z.object({
  categoryId: z.uuid().optional(),
  active: z.enum(["true", "false"]).optional(),
  q: z.string().min(1).max(100).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).optional(),
});

const createMenuItemBodySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
  categoryId: z.uuid().nullable().optional(),
  basePrice: z.number().int().min(0),
  taxClassId: z.uuid().nullable().optional(),
  stationId: z.uuid().nullable().optional(),
});

const updateMenuItemBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().nullable().optional(),
  categoryId: z.uuid().nullable().optional(),
  basePrice: z.number().int().min(0).optional(),
  taxClassId: z.uuid().nullable().optional(),
  stationId: z.uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

/** Multipart upload for the item image: png, jpeg, or webp, up to 2 MB. */
const itemImageFileSchema = z
  .file()
  .mime(["image/png", "image/jpeg", "image/webp"])
  .max(2 * 1024 * 1024);

const ITEM_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/**
 * The item form. Fields match the engine's create/update bodies except the
 * price: the user types the major-unit amount (e.g. "12.50") and it is
 * converted to integer minor units through the workspace's `minorUnits`
 * when the body is built. The reference ids are plain strings — an empty
 * value means "none"/"workspace default" and is sent as `null`.
 */
type MenuItemFormValues = {
  name: string;
  description: string;
  price: string;
  categoryId: string;
  taxClassId: string;
  stationId: string;
};

type MenuItemFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  priceRequired: string;
  priceInvalid: string;
};

function createMenuItemFormSchema(
  messages: MenuItemFormMessages,
  minorUnits: number,
) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    description: z.string(),
    price: z
      .string()
      .min(1, messages.priceRequired)
      .refine(
        (value) => parseMinorUnits(value, minorUnits) !== null,
        messages.priceInvalid,
      ),
    categoryId: z.string(),
    taxClassId: z.string(),
    stationId: z.string(),
  });
}

type MenuItem = ApiJsonResponse<"getMenuItems">["items"][number];
type GetMenuItemsResponse = ApiJsonResponse<"getMenuItems">;
type GetMenuItemResponse = ApiJsonResponse<"getMenuItemById">;
type CreateMenuItemResponse = ApiJsonResponse<"createMenuItem", 201>;
type UpdateMenuItemResponse = ApiJsonResponse<"updateMenuItem">;
type ArchiveMenuItemResponse = ApiJsonResponse<"archiveMenuItem">;
type UpdateMenuItemImageResponse = ApiJsonResponse<"updateMenuItemImage">;
type CreateMenuItemBody = ApiRequestBody<"createMenuItem">;
type UpdateMenuItemBody = ApiRequestBody<"updateMenuItem">;
type ListItemsQuery = z.infer<typeof listItemsQuerySchema>;

export {
  ITEM_IMAGE_MAX_BYTES,
  createMenuItemBodySchema,
  createMenuItemFormSchema,
  itemImageFileSchema,
  itemImageResponseSchema,
  itemResponseSchema,
  itemsResponseSchema,
  listItemsQuerySchema,
  menuItemSchema,
  updateMenuItemBodySchema,
};
export type {
  ArchiveMenuItemResponse,
  CreateMenuItemBody,
  CreateMenuItemResponse,
  GetMenuItemResponse,
  GetMenuItemsResponse,
  ListItemsQuery,
  MenuItem,
  MenuItemFormMessages,
  MenuItemFormValues,
  UpdateMenuItemBody,
  UpdateMenuItemImageResponse,
  UpdateMenuItemResponse,
};
