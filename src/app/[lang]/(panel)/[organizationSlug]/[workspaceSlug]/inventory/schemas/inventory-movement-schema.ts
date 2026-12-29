import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors one ledger row of the stock movements table. Movements are never
 * activity-logged (too chatty) — they emit `inventory.movement.recorded`
 * and the stock projection refetches. `quantity` is the signed ledger
 * amount in `unit` (already converted to the ingredient's base unit by the
 * engine before it lands in the ledger), `unitCost` snapshots the
 * ingredient's cost at write time, and `sourceType`/`sourceId` anchor the
 * movement on its producer (purchase order, count or order) — null for the
 * direct waste/adjustment entry points.
 */
const inventoryMovementSchema = z.object({
  seq: z.number().int(),
  workspaceId: z.uuid(),
  ingredientId: z.uuid(),
  type: z.enum([
    "receipt",
    "depletion",
    "waste",
    "count_adjustment",
    "manual_adjustment",
  ]),
  quantity: z.number(),
  unit: z.string().max(50),
  unitCost: z.number().int().nullable(),
  sourceType: z.enum(["purchase_order", "stock_count", "order"]).nullable(),
  sourceId: z.uuid().nullable(),
  actorUserId: z.string().nullable(),
  reason: z.string().max(255).nullable(),
  createdAt: z.string(),
});

/**
 * The two direct movement bodies share the same surface — the sign
 * discipline lives in the form layer (waste takes a positive quantity, a
 * manual adjustment a signed non-zero one) while the body schemas stay the
 * engine's permissive number. The `unit` is any unit string the workspace
 * declares a conversion for toward the ingredient's base unit; an unknown
 * pair is rejected with 409, never silently assumed.
 */
const recordWasteBodySchema = z.object({
  ingredientId: z.uuid(),
  quantity: z.number(),
  unit: z.string().min(1).max(50),
  reason: z.string().min(1).max(255),
});

const recordAdjustmentBodySchema = z.object({
  ingredientId: z.uuid(),
  quantity: z.number(),
  unit: z.string().min(1).max(50),
  reason: z.string().min(1).max(255),
});

/**
 * The movement form. The quantity is typed as a decimal string (e.g.
 * "1.5") and parsed on submit — quantities are ledger numbers, not money,
 * so no minor-unit arithmetic is involved. The unit is a free-text input
 * (≤50 chars) prefilled with the selected ingredient's base unit.
 */
type MovementMode = "waste" | "adjustment";

type MovementFormValues = {
  ingredientId: string;
  quantity: string;
  unit: string;
  reason: string;
};

type MovementFormMessages = {
  ingredientRequired: string;
  quantityRequired: string;
  quantityPositive: string;
  quantityNonZero: string;
  unitRequired: string;
  unitTooLong: string;
  reasonRequired: string;
  reasonTooLong: string;
};

/**
 * Parses a decimal quantity input. Empty or non-finite values are invalid;
 * the sign rules are applied separately by the mode-aware refine below.
 */
function parseDecimalQuantity(value: string): number | null {
  const trimmed = value.trim();

  if (trimmed === "") return null;

  const parsed = Number(trimmed);

  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Form schemas are built through a factory so validation messages come
 * from the dictionary, never from zod's English defaults. Waste takes a
 * strictly positive quantity (the ledger applies the negative sign); a
 * manual adjustment takes any non-zero signed quantity.
 */
function createMovementFormSchema(
  messages: MovementFormMessages,
  mode: MovementMode
) {
  return z.object({
    ingredientId: z.string().min(1, messages.ingredientRequired),
    quantity: z
      .string()
      .refine(
        (value) => parseDecimalQuantity(value) !== null,
        { message: messages.quantityRequired }
      )
      .refine(
        (value) => {
          const parsed = parseDecimalQuantity(value);

          if (parsed === null) return true;

          return mode === "waste" ? parsed > 0 : parsed !== 0;
        },
        {
          message:
            mode === "waste"
              ? messages.quantityPositive
              : messages.quantityNonZero,
        }
      ),
    unit: z.string().min(1, messages.unitRequired).max(50, messages.unitTooLong),
    reason: z
      .string()
      .min(1, messages.reasonRequired)
      .max(255, messages.reasonTooLong),
  });
}

type InventoryMovement = ApiJsonResponse<"recordWaste", 201>["movement"];
type RecordWasteBody = ApiRequestBody<"recordWaste">;
type RecordAdjustmentBody = ApiRequestBody<"recordAdjustment">;

export {
  createMovementFormSchema,
  inventoryMovementSchema,
  recordAdjustmentBodySchema,
  recordWasteBodySchema,
};
export type {
  InventoryMovement,
  MovementFormMessages,
  MovementFormValues,
  MovementMode,
  RecordAdjustmentBody,
  RecordWasteBody,
};
