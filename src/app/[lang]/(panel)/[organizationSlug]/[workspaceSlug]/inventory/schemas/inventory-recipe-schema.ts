import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's recipe version rows — the bills of materials behind
 * menu items. Editing never mutates a version: create and update both
 * insert the next version row of the item/variant scope and flip
 * `is_current`, so historical orders keep resolving against the version
 * that was live when they happened. Every line snapshots the ingredient's
 * cost at version creation (integer minor units).
 */
const recipeSummarySchema = z.object({
  id: z.uuid(),
  menuItemId: z.uuid(),
  // Null: the recipe applies to all variants of the item.
  variantId: z.uuid().nullable(),
  version: z.number().int(),
  // Portions one batch produces.
  yieldQty: z.number(),
  isCurrent: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  menuItemName: z.string(),
});

const recipeLineSchema = z.object({
  id: z.uuid(),
  recipeId: z.uuid(),
  ingredientId: z.uuid(),
  quantity: z.number(),
  unit: z.string().max(50),
  wastePercent: z.number().int(),
  // Snapshot of the ingredient's cost at version creation (minor units).
  costPerBaseUnit: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
  ingredientName: z.string(),
});

const recipeDetailSchema = recipeSummarySchema.extend({
  lines: z.array(recipeLineSchema),
});

/**
 * The engine's line input. `wastePercent` (prep loss 0–100) is optional and
 * defaults to 0 engine-side; `variantId` null/omitted applies to all
 * variants of the item.
 */
const recipeLineInputSchema = z.object({
  ingredientId: z.uuid(),
  quantity: z.number().positive(),
  unit: z.string().min(1).max(50),
  wastePercent: z.number().int().min(0).max(100).optional(),
});

const createRecipeBodySchema = z.object({
  menuItemId: z.uuid(),
  variantId: z.uuid().nullable().optional(),
  yieldQty: z.number().positive(),
  ingredients: z.array(recipeLineInputSchema).min(1),
});

/**
 * The revision body: omitted fields clone the addressed version
 * (`ingredients` omitted clones its lines, `yieldQty` omitted keeps it),
 * the new row becomes the current one. The item never moves — the service
 * resolves it from the addressed row — while the variant scope can.
 */
const updateRecipeBodySchema = z.object({
  yieldQty: z.number().positive().optional(),
  variantId: z.uuid().nullable().optional(),
  ingredients: z.array(recipeLineInputSchema).optional(),
});

/**
 * The recipe form. Numbers are typed as decimal strings (ledger numbers,
 * not money) and parsed on submit; the variant select holds "" for the
 * item-wide scope and the prep-loss input "" for no loss.
 */
type RecipeFormValues = {
  menuItemId: string;
  variantId: string;
  yieldQty: string;
  ingredients: Array<{
    ingredientId: string;
    quantity: string;
    unit: string;
    wastePercent: string;
  }>;
};

type RecipeFormMessages = {
  menuItemRequired: string;
  yieldRequired: string;
  yieldPositive: string;
  atLeastOneLine: string;
  lineIngredientRequired: string;
  lineQuantityRequired: string;
  lineQuantityPositive: string;
  lineUnitRequired: string;
  lineUnitTooLong: string;
  lineWastePercentInvalid: string;
};

function parseDecimalQuantity(value: string): number | null {
  const trimmed = value.trim();

  if (trimmed === "") return null;

  const parsed = Number(trimmed);

  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Form schemas are built through a factory so validation messages come
 * from the dictionary, never from zod's English defaults. The engine
 * requires at least one line (min 1), each line a distinct ingredient with
 * a unit the workspace can explicitly convert to the ingredient's base
 * unit — the conversion pairing is the engine's runtime check (409), the
 * form only validates the input shapes.
 */
function createRecipeFormSchema(messages: RecipeFormMessages) {
  const lineSchema = z.object({
    ingredientId: z.string().min(1, messages.lineIngredientRequired),
    quantity: z
      .string()
      .refine((value) => parseDecimalQuantity(value) !== null, {
        message: messages.lineQuantityRequired,
      })
      .refine(
        (value) => {
          const parsed = parseDecimalQuantity(value);

          return parsed === null ? true : parsed > 0;
        },
        { message: messages.lineQuantityPositive },
      ),
    unit: z
      .string()
      .min(1, messages.lineUnitRequired)
      .max(50, messages.lineUnitTooLong),
    wastePercent: z
      .string()
      .refine((value) => {
        const trimmed = value.trim();

        if (trimmed === "") return true;

        const parsed = Number(trimmed);

        return (
          Number.isInteger(parsed) && parsed >= 0 && parsed <= 100
        );
      }, { message: messages.lineWastePercentInvalid }),
  });

  return z.object({
    menuItemId: z.string().min(1, messages.menuItemRequired),
    variantId: z.string(),
    yieldQty: z
      .string()
      .refine((value) => parseDecimalQuantity(value) !== null, {
        message: messages.yieldRequired,
      })
      .refine(
        (value) => {
          const parsed = parseDecimalQuantity(value);

          return parsed === null ? true : parsed > 0;
        },
        { message: messages.yieldPositive },
      ),
    ingredients: z.array(lineSchema).min(1, messages.atLeastOneLine),
  });
}

type InventoryRecipe = ApiJsonResponse<"getRecipes">["recipes"][number];
type RecipeDetail = NonNullable<ApiJsonResponse<"getRecipe">["recipe"]>;
type CreateRecipeBody = ApiRequestBody<"createRecipe">;
type UpdateRecipeBody = ApiRequestBody<"updateRecipe">;

export {
  createRecipeBodySchema,
  createRecipeFormSchema,
  recipeDetailSchema,
  recipeLineInputSchema,
  recipeLineSchema,
  recipeSummarySchema,
  updateRecipeBodySchema,
};
export type {
  CreateRecipeBody,
  InventoryRecipe,
  RecipeDetail,
  RecipeFormMessages,
  RecipeFormValues,
  UpdateRecipeBody,
};
