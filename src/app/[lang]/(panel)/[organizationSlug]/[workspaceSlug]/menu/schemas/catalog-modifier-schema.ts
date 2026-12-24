import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";
import { parseSignedMinorUnits } from "@/lib/format-money";

/**
 * Mirrors the engine's modifier group / modifier / nesting entities. The
 * shapes are the generated OpenAPI responses of the modifier-group
 * operations; the zod schemas stay as the runtime validation layer for the
 * services in this feature.
 */
const catalogModifierGroupSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  minSelects: z.number().int().min(0),
  maxSelects: z.number().int().min(0).nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const catalogModifierSchema = z.object({
  id: z.uuid(),
  modifierGroupId: z.uuid(),
  name: z.string(),
  priceDelta: z.number().int(),
  position: z.number().int(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const catalogModifierNestingSchema = z.object({
  id: z.uuid(),
  parentGroupId: z.uuid(),
  childGroupId: z.uuid(),
  position: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** One entry of `getChildModifierGroups`: the edge plus the child group. */
const catalogModifierGroupChildSchema = z.object({
  nesting: catalogModifierNestingSchema,
  group: catalogModifierGroupSchema,
});

const createModifierGroupBodySchema = z.object({
  name: z.string().min(1).max(100),
  minSelects: z.number().int().min(0).optional(),
  maxSelects: z.number().int().min(0).nullable().optional(),
});

const updateModifierGroupBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  minSelects: z.number().int().min(0).optional(),
  maxSelects: z.number().int().min(0).nullable().optional(),
  isActive: z.boolean().optional(),
});

const createModifierBodySchema = z.object({
  name: z.string().min(1).max(100),
  priceDelta: z.number().int(),
});

const updateModifierBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  priceDelta: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

const attachChildGroupBodySchema = z.object({
  childGroupId: z.uuid(),
});

/**
 * The modifier group form. The name is the only text input; the selection
 * rules arrive as strings from number inputs — an empty `minSelects` means
 * 0, an empty `maxSelects` means unlimited (`null` to the engine).
 */
const modifierGroupFormSchema = z.object({
  name: z.string(),
  minSelects: z.string(),
  maxSelects: z.string(),
});

type ModifierGroupFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  minInvalid: string;
  maxInvalid: string;
  minExceedsMax: string;
};

function parseCountInput(value: string): number | null {
  const trimmed = value.trim();

  if (!/^\d+$/.test(trimmed)) return null;

  const parsed = Number(trimmed);

  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults. The merged rules must
 * keep minSelects <= maxSelects (the engine rejects the merge with 409).
 */
function createModifierGroupFormSchema(messages: ModifierGroupFormMessages) {
  return z
    .object({
      name: z
        .string()
        .min(1, messages.nameRequired)
        .max(100, messages.nameTooLong),
      minSelects: z.string(),
      maxSelects: z.string(),
    })
    .superRefine((values, ctx) => {
      const minSelects =
        values.minSelects.trim() === ""
          ? 0
          : parseCountInput(values.minSelects);
      const maxSelects =
        values.maxSelects.trim() === ""
          ? null
          : parseCountInput(values.maxSelects);

      if (minSelects === null) {
        ctx.addIssue({
          code: "custom",
          path: ["minSelects"],
          message: messages.minInvalid,
        });
      }

      if (values.maxSelects.trim() !== "" && maxSelects === null) {
        ctx.addIssue({
          code: "custom",
          path: ["maxSelects"],
          message: messages.maxInvalid,
        });
      }

      if (minSelects !== null && maxSelects !== null && minSelects > maxSelects) {
        ctx.addIssue({
          code: "custom",
          path: ["maxSelects"],
          message: messages.minExceedsMax,
        });
      }
    });
}

/**
 * The modifier form. `priceDelta` is a signed amount in minor units typed as
 * a major-unit decimal string (negative deltas are legal).
 */
const modifierFormSchema = z.object({
  name: z.string(),
  priceDelta: z.string(),
});

type ModifierFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  priceInvalid: string;
};

function createModifierFormSchema(messages: ModifierFormMessages) {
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
  });
}

type CatalogModifierGroup = ApiJsonResponse<"getModifierGroups">["modifierGroups"][number];
type CatalogModifier = ApiJsonResponse<"getGroupModifiers">["modifiers"][number];
type CatalogModifierNesting = z.infer<typeof catalogModifierNestingSchema>;
type CatalogModifierGroupChild = z.infer<typeof catalogModifierGroupChildSchema>;
type CreateModifierGroupBody = ApiRequestBody<"createModifierGroup">;
type UpdateModifierGroupBody = ApiRequestBody<"updateModifierGroup">;
type CreateModifierBody = ApiRequestBody<"createModifier">;
type UpdateModifierBody = ApiRequestBody<"updateModifier">;
type AttachChildModifierGroupBody = ApiRequestBody<"attachChildModifierGroup">;
type ModifierGroupFormValues = z.infer<typeof modifierGroupFormSchema>;
type ModifierFormValues = z.infer<typeof modifierFormSchema>;

export {
  attachChildGroupBodySchema,
  catalogModifierGroupChildSchema,
  catalogModifierGroupSchema,
  catalogModifierNestingSchema,
  catalogModifierSchema,
  createModifierBodySchema,
  createModifierFormSchema,
  createModifierGroupBodySchema,
  createModifierGroupFormSchema,
  modifierFormSchema,
  modifierGroupFormSchema,
  updateModifierBodySchema,
  updateModifierGroupBodySchema,
};
export type {
  AttachChildModifierGroupBody,
  CatalogModifier,
  CatalogModifierGroup,
  CatalogModifierGroupChild,
  CatalogModifierNesting,
  CreateModifierBody,
  CreateModifierGroupBody,
  ModifierFormMessages,
  ModifierFormValues,
  ModifierGroupFormMessages,
  ModifierGroupFormValues,
  UpdateModifierBody,
  UpdateModifierGroupBody,
};
