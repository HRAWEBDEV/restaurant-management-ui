import { isAxiosError } from "axios";
import { z } from "zod";

import {
  inventoryIngredientStockSchema,
  inventoryStockRowSchema,
} from "../schemas/inventory-stock-schema";
import type { StockFilter } from "../schemas/inventory-stock-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * The stock on-hand projection — the workspace's ingredients joined with
 * their par rows. There are no mutations here: the ledger is fed
 * server-side (purchase-order receipts, order depletion, waste, counts),
 * and the page only ever reads projections.
 */
const INVENTORY_STOCK_PATH = "/v1/workspace/inventory/stock";

const stockResponseSchema = z.object({
  stock: z.array(inventoryStockRowSchema),
});

/**
 * The per-ingredient slice of the on-hand projection (the engine's
 * `getIngredientStock`): the row plus `belowPar` and
 * `suggestedOrderQuantity`, all quantities in the ingredient's base unit.
 */
const ingredientStockResponseSchema = z.object({
  stock: inventoryIngredientStockSchema,
});

type GetStockResponse = ApiJsonResponse<"getStock">;

type GetStockErrorStatus = 401 | 403;

function getStockErrorStatus(error: unknown): GetStockErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

/**
 * Reads the on-hand projection. `?belowPar=true` keeps only ingredients at
 * or below their reorder threshold (no par row → never matches); the wire
 * value is the string "true"/"false", omitted entirely when unset.
 */
async function getStock(filter: StockFilter = {}): Promise<GetStockResponse> {
  const { data } = await api.get(INVENTORY_STOCK_PATH, {
    params:
      filter.belowPar === undefined ? {} : { belowPar: String(filter.belowPar) },
  });

  return stockResponseSchema.parse(data);
}

type GetIngredientStockResponse = ApiJsonResponse<"getIngredientStock">;

type GetIngredientStockErrorStatus = 400 | 401 | 403 | 404;

function getIngredientStockErrorStatus(
  error: unknown
): GetIngredientStockErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404
  ) {
    return status;
  }

  return null;
}

/**
 * The per-ingredient stock path, beneath the shared stock root — the cache
 * key rides the `[INVENTORY_STOCK_PATH]` prefix, so the existing prefix
 * invalidations (receipts, par saves, movements, the event-stream sweep)
 * keep per-ingredient entries fresh too.
 */
function getIngredientStockPath(ingredientId: string): string {
  return `${INVENTORY_STOCK_PATH}/${ingredientId}`;
}

/**
 * Reads one ingredient's on-hand projection: the ledger balance, the par
 * row when one exists, `belowPar` and `suggestedOrderQuantity`
 * (par_quantity − on_hand, clamped at zero; 0 without a par row) — the
 * purchase-order form's suggested amount. Quantities are in the
 * ingredient's base unit. 404 covers both a missing and a foreign
 * workspace's ingredient.
 */
async function getIngredientStock(
  ingredientId: string
): Promise<GetIngredientStockResponse> {
  const { data } = await api.get(getIngredientStockPath(ingredientId));

  return ingredientStockResponseSchema.parse(data);
}

export type {
  GetIngredientStockErrorStatus,
  GetIngredientStockResponse,
  GetStockErrorStatus,
  GetStockResponse,
};
export {
  INVENTORY_STOCK_PATH,
  getIngredientStock,
  getIngredientStockErrorStatus,
  getIngredientStockPath,
  getStock,
  getStockErrorStatus,
  ingredientStockResponseSchema,
  stockResponseSchema,
};
