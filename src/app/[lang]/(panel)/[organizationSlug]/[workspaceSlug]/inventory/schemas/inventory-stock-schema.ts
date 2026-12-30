import { z } from "zod";

import type { ApiJsonResponse } from "@/api-spec/api-operations";

/**
 * Mirrors one `getStock` row: the ingredient entity plus the on-hand
 * projection and its par row. On-hand is never stored — it is the SQL sum
 * of the signed ledger movements, in the ingredient's base unit, so it can
 * be fractional. Archived ingredients are included (their stock is still
 * real); a missing par row leaves both par fields null.
 */
const inventoryStockRowSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  baseUnit: z.enum(["gram", "ml", "each"]),
  costPerBaseUnit: z.number().int(),
  supplierId: z.uuid().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  onHand: z.number(),
  parQuantity: z.number().nullable(),
  reorderThreshold: z.number().nullable(),
});

/**
 * Mirrors one `getIngredientStock` row: the on-hand slice plus the par
 * row's derived fields — `belowPar` (at or below the reorder threshold,
 * never true without a par row) and `suggestedOrderQuantity`
 * (par_quantity − on_hand, clamped at zero; 0 without a par row — the
 * purchase-order form's suggested amount). All quantities are in the
 * ingredient's base unit.
 */
const inventoryIngredientStockSchema = inventoryStockRowSchema.extend({
  belowPar: z.boolean(),
  suggestedOrderQuantity: z.number(),
});

/**
 * The below-par filter is a string query param on the wire
 * (`?belowPar=true|false`); the page keeps it boolean and lets the service
 * serialize.
 */
type StockFilter = {
  belowPar?: boolean;
};

type InventoryStockRow =
  ApiJsonResponse<"getStock">["stock"][number];

type InventoryIngredientStock =
  ApiJsonResponse<"getIngredientStock">["stock"];

export { inventoryIngredientStockSchema, inventoryStockRowSchema };
export type {
  InventoryIngredientStock,
  InventoryStockRow,
  StockFilter,
};
