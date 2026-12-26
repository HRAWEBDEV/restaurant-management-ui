import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";
import {
  parseMinorUnits,
  parseSignedMinorUnits,
} from "@/lib/format-money";
import { catalogModifierGroupSchema } from "./catalog-modifier-schema";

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
 * Mirrors the engine's menu item variant row. `priceDelta` is a signed
 * integer in minor units (legal in either direction).
 */
const itemVariantSchema = z.object({
  id: z.uuid(),
  menuItemId: z.uuid(),
  name: z.string(),
  priceDelta: z.number().int(),
  isDefault: z.boolean(),
  position: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const variantsResponseSchema = z.object({
  variants: z.array(itemVariantSchema),
});

/** Create/update/delete variant responses all return `{ variant }` payloads
 * with a nullable row. */
const variantResponseSchema = z.object({
  variant: itemVariantSchema.nullable(),
});

const createItemVariantBodySchema = z.object({
  name: z.string().min(1).max(100),
  priceDelta: z.number().int(),
  isDefault: z.boolean().optional(),
});

const updateItemVariantBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  priceDelta: z.number().int().optional(),
  isDefault: z.boolean().optional(),
});

/**
 * The variant form. `priceDelta` is a signed amount typed as a major-unit
 * decimal string (negative deltas are legal) and converted to minor units
 * when the body is built.
 */
const variantFormSchema = z.object({
  name: z.string(),
  priceDelta: z.string(),
  isDefault: z.boolean(),
});

type VariantFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  priceInvalid: string;
};

function createVariantFormSchema(messages: VariantFormMessages) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    priceDelta: z.string().refine(
      // Validate against exponent 0: the input is a major-unit decimal and
      // must resolve to an integer (minor units 10^0 = 1).
      (value) => parseSignedMinorUnits(value, 0) !== null,
      { message: messages.priceInvalid },
    ),
    isDefault: z.boolean(),
  });
}

/**
 * The engine's item → modifier-group attachment edge. The attached group row
 * is the same entity the modifier-groups page serves.
 */
const itemModifierAttachmentSchema = z.object({
  id: z.uuid(),
  menuItemId: z.uuid(),
  modifierGroupId: z.uuid(),
  position: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const itemModifierAttachmentEntrySchema = z.object({
  attachment: itemModifierAttachmentSchema,
  group: catalogModifierGroupSchema,
});

const itemModifierGroupsResponseSchema = z.object({
  attachments: z.array(itemModifierAttachmentEntrySchema),
});

const itemModifierAttachmentResponseSchema = z.object({
  attachment: itemModifierAttachmentSchema.nullable(),
});

const attachModifierGroupBodySchema = z.object({
  modifierGroupId: z.uuid(),
});

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
/**
 * The engine returns Postgres `time` values, which serialize with seconds
 * ("11:00:00") even though the API contract documents them as `HH:MM`.
 */
const ENGINE_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Postgres `time` normalization: trim the engine's seconds back to `HH:MM`. */
function engineTimeToHHMM(time: string): string {
  return time.slice(0, 5);
}

/**
 * Mirrors the engine's availability window. `daysOfWeek` is a list of 0–6
 * integers (0 = Sunday); `startTime`/`endTime` arrive as Postgres `time`
 * strings ("11:00:00") and are normalized to `HH:MM` (an end before the
 * start is an overnight wrap); the effective range holds `YYYY-MM-DD`
 * dates as plain strings.
 */
const availabilityWindowSchema = z.object({
  id: z.uuid(),
  menuItemId: z.uuid(),
  daysOfWeek: z.array(z.number().int().min(0).max(6)),
  startTime: z.string().regex(ENGINE_TIME_PATTERN).transform(engineTimeToHHMM),
  endTime: z.string().regex(ENGINE_TIME_PATTERN).transform(engineTimeToHHMM),
  effectiveFrom: z.string().nullable(),
  effectiveUntil: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const availabilityWindowsResponseSchema = z.object({
  windows: z.array(availabilityWindowSchema),
});

/** Create/delete window responses both return `{ window }` with a nullable row. */
const availabilityWindowResponseSchema = z.object({
  window: availabilityWindowSchema.nullable(),
});

const createAvailabilityWindowBodySchema = z.object({
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1),
  startTime: z.string().regex(TIME_PATTERN),
  endTime: z.string().regex(TIME_PATTERN),
  effectiveFrom: z.string().regex(DATE_PATTERN).nullable().optional(),
  effectiveUntil: z.string().regex(DATE_PATTERN).nullable().optional(),
});

/** The 86 switch body: `until` is an ISO date-time, `null` = no expiry. */
const setSoldOutBodySchema = z.object({
  until: z.string().nullable().optional(),
});

/**
 * The availability-window form. Days are a boolean map keyed by the day
 * index ("0"–"6"); times are `HH:MM` strings; the seasonal dates are
 * `YYYY-MM-DD` strings (empty = none).
 */
const availabilityWindowFormSchema = z.object({
  days: z.record(z.enum(["0", "1", "2", "3", "4", "5", "6"]), z.boolean()),
  startTime: z.string(),
  endTime: z.string(),
  effectiveFrom: z.string(),
  effectiveUntil: z.string(),
});

type AvailabilityWindowFormMessages = {
  noDaySelected: string;
  timeInvalid: string;
  windowZeroLength: string;
  dateInvalid: string;
  datesReversed: string;
};

function createAvailabilityWindowFormSchema(
  messages: AvailabilityWindowFormMessages,
) {
  return z
    .object({
      days: z.record(z.enum(["0", "1", "2", "3", "4", "5", "6"]), z.boolean()),
      startTime: z.string().refine(
        (value) => TIME_PATTERN.test(value),
        { message: messages.timeInvalid },
      ),
      endTime: z.string().refine(
        (value) => TIME_PATTERN.test(value),
        { message: messages.timeInvalid },
      ),
      effectiveFrom: z.string(),
      effectiveUntil: z.string(),
    })
    .superRefine((values, ctx) => {
      const selectedDays = Object.values(values.days).some(Boolean);

      if (!selectedDays) {
        ctx.addIssue({
          code: "custom",
          path: ["days"],
          message: messages.noDaySelected,
        });
      }

      if (
        TIME_PATTERN.test(values.startTime) &&
        TIME_PATTERN.test(values.endTime) &&
        values.startTime === values.endTime
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["endTime"],
          message: messages.windowZeroLength,
        });
      }

      if (values.effectiveFrom !== "" && !DATE_PATTERN.test(values.effectiveFrom)) {
        ctx.addIssue({
          code: "custom",
          path: ["effectiveFrom"],
          message: messages.dateInvalid,
        });
      }

      if (values.effectiveUntil !== "" && !DATE_PATTERN.test(values.effectiveUntil)) {
        ctx.addIssue({
          code: "custom",
          path: ["effectiveUntil"],
          message: messages.dateInvalid,
        });
      }

      if (
        DATE_PATTERN.test(values.effectiveFrom) &&
        DATE_PATTERN.test(values.effectiveUntil) &&
        values.effectiveFrom > values.effectiveUntil
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["effectiveUntil"],
          message: messages.datesReversed,
        });
      }
    });
}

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
type DeleteMenuItemImageResponse = ApiJsonResponse<"deleteMenuItemImage">;
type CreateMenuItemBody = ApiRequestBody<"createMenuItem">;
type UpdateMenuItemBody = ApiRequestBody<"updateMenuItem">;
type ListItemsQuery = z.infer<typeof listItemsQuerySchema>;

type ItemVariant = z.infer<typeof itemVariantSchema>;
type GetItemVariantsResponse = ApiJsonResponse<"getItemVariants">;
type CreateItemVariantResponse = ApiJsonResponse<"createItemVariant", 201>;
type UpdateItemVariantResponse = ApiJsonResponse<"updateItemVariant">;
type DeleteItemVariantResponse = ApiJsonResponse<"deleteItemVariant">;
type CreateItemVariantBody = ApiRequestBody<"createItemVariant">;
type UpdateItemVariantBody = ApiRequestBody<"updateItemVariant">;
type VariantFormValues = z.infer<typeof variantFormSchema>;

type ItemModifierAttachment = z.infer<typeof itemModifierAttachmentSchema>;
type ItemModifierAttachmentEntry = z.infer<
  typeof itemModifierAttachmentEntrySchema
>;
type GetItemModifierGroupsResponse = ApiJsonResponse<"getItemModifierGroups">;
type AttachModifierGroupResponse = ApiJsonResponse<"attachModifierGroup", 201>;
type DetachModifierGroupResponse = ApiJsonResponse<"detachModifierGroup">;
type AttachModifierGroupBody = ApiRequestBody<"attachModifierGroup">;

type AvailabilityWindow = z.infer<typeof availabilityWindowSchema>;
type GetAvailabilityWindowsResponse = ApiJsonResponse<"getAvailabilityWindows">;
type CreateAvailabilityWindowResponse = ApiJsonResponse<
  "createAvailabilityWindow",
  201
>;
type DeleteAvailabilityWindowResponse = ApiJsonResponse<
  "deleteAvailabilityWindow"
>;
type CreateAvailabilityWindowBody = ApiRequestBody<"createAvailabilityWindow">;
type AvailabilityWindowFormValues = z.infer<typeof availabilityWindowFormSchema>;

type SetSoldOutResponse = ApiJsonResponse<"setSoldOut">;
type RestockMenuItemResponse = ApiJsonResponse<"restockMenuItem">;
type SetSoldOutBody = ApiRequestBody<"setSoldOut">;

export {
  ITEM_IMAGE_MAX_BYTES,
  attachModifierGroupBodySchema,
  availabilityWindowFormSchema,
  availabilityWindowResponseSchema,
  availabilityWindowSchema,
  availabilityWindowsResponseSchema,
  createAvailabilityWindowBodySchema,
  createAvailabilityWindowFormSchema,
  createItemVariantBodySchema,
  createMenuItemBodySchema,
  createMenuItemFormSchema,
  createVariantFormSchema,
  itemImageFileSchema,
  itemImageResponseSchema,
  itemModifierAttachmentEntrySchema,
  itemModifierAttachmentResponseSchema,
  itemModifierAttachmentSchema,
  itemModifierGroupsResponseSchema,
  itemResponseSchema,
  itemVariantSchema,
  itemsResponseSchema,
  listItemsQuerySchema,
  menuItemSchema,
  setSoldOutBodySchema,
  updateItemVariantBodySchema,
  updateMenuItemBodySchema,
  variantFormSchema,
  variantResponseSchema,
  variantsResponseSchema,
};
export type {
  ArchiveMenuItemResponse,
  AttachModifierGroupBody,
  AttachModifierGroupResponse,
  AvailabilityWindow,
  AvailabilityWindowFormMessages,
  AvailabilityWindowFormValues,
  CreateAvailabilityWindowBody,
  CreateAvailabilityWindowResponse,
  CreateItemVariantBody,
  CreateItemVariantResponse,
  CreateMenuItemBody,
  CreateMenuItemResponse,
  DeleteAvailabilityWindowResponse,
  DeleteItemVariantResponse,
  DeleteMenuItemImageResponse,
  DetachModifierGroupResponse,
  GetAvailabilityWindowsResponse,
  GetItemModifierGroupsResponse,
  GetItemVariantsResponse,
  GetMenuItemResponse,
  GetMenuItemsResponse,
  ItemModifierAttachment,
  ItemModifierAttachmentEntry,
  ItemVariant,
  ListItemsQuery,
  MenuItem,
  MenuItemFormMessages,
  MenuItemFormValues,
  RestockMenuItemResponse,
  SetSoldOutBody,
  SetSoldOutResponse,
  UpdateItemVariantBody,
  UpdateItemVariantResponse,
  UpdateMenuItemBody,
  UpdateMenuItemImageResponse,
  UpdateMenuItemResponse,
  VariantFormMessages,
  VariantFormValues,
};
