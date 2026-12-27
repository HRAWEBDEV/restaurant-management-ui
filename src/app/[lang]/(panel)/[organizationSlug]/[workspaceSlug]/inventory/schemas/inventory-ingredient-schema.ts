import { z } from "zod";

import { parseMinorUnits } from "@/lib/format-money";
import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's inventory ingredient entity. The shape is the
 * generated OpenAPI response of the ingredient operations; the zod schema
 * stays as the runtime validation layer for the services in this feature.
 * Every stock movement is stored in the ingredient's `baseUnit`
 * (gram | ml | each), so the ledger reinterprets the whole history if the
 * base unit ever changed — the engine rejects that with 409 once movements
 * exist. `costPerBaseUnit` is the last known cost in integer minor units;
 * recipe versions snapshot it. Delete is a hard delete when nothing
 * references the row and a silent archive (`isActive: false`) otherwise.
 */
const inventoryIngredientSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  baseUnit: z.enum(["gram", "ml", "each"]),
  costPerBaseUnit: z.number().int(),
  supplierId: z.uuid().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createIngredientBodySchema = z.object({
  name: z.string().min(1).max(100),
  baseUnit: z.enum(["gram", "ml", "each"]),
  costPerBaseUnit: z.number().int().min(0).optional(),
  supplierId: z.uuid().nullable().optional(),
});

/**
 * The engine's update body carries the whole editable surface: the name,
 * base unit, cost, supplier and the active flag. The list's delete action
 * is the only thing that touches `isActive` (through the engine's
 * delete-or-archive semantics), so the form never sends it.
 */
const updateIngredientBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  baseUnit: z.enum(["gram", "ml", "each"]).optional(),
  costPerBaseUnit: z.number().int().min(0).optional(),
  supplierId: z.uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

/**
 * The ingredient form. The cost is typed as a major-unit string (e.g.
 * "12.50") and converted to integer minor units through the workspace's
 * `minorUnits` when the body is built — the same convention as the menu
 * item price. The supplier id is a plain string — an empty value means
 * "no supplier" and is sent as `null`.
 */
type IngredientFormValues = {
  name: string;
  baseUnit: "gram" | "ml" | "each";
  cost: string;
  supplierId: string;
};

type IngredientFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  costInvalid: string;
};

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults.
 */
function createIngredientFormSchema(
  messages: IngredientFormMessages,
  minorUnits: number,
) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    baseUnit: z.enum(["gram", "ml", "each"]),
    // The cost input rejects negative values itself; the schema only
    // requires the string to resolve to non-negative minor units.
    cost: z.string().refine(
      (value) => {
        const minorUnitsValue = parseMinorUnits(value, minorUnits);

        return minorUnitsValue !== null && minorUnitsValue >= 0;
      },
      { message: messages.costInvalid },
    ),
    supplierId: z.string(),
  });
}

type InventoryIngredient =
  ApiJsonResponse<"getIngredients">["ingredients"][number];
type CreateIngredientBody = ApiRequestBody<"createIngredient">;
type UpdateIngredientBody = ApiRequestBody<"updateIngredient">;

export {
  createIngredientBodySchema,
  createIngredientFormSchema,
  inventoryIngredientSchema,
  updateIngredientBodySchema,
};
export type {
  CreateIngredientBody,
  IngredientFormMessages,
  IngredientFormValues,
  InventoryIngredient,
  UpdateIngredientBody,
};
