import { isAxiosError } from "axios";
import { z } from "zod";

import { inventoryStockRowSchema } from "../schemas/inventory-stock-schema";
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

export type { GetStockErrorStatus, GetStockResponse };
export {
  INVENTORY_STOCK_PATH,
  getStock,
  getStockErrorStatus,
  stockResponseSchema,
};
