import { isAxiosError } from "axios";
import { z } from "zod";

import {
  inventoryMovementSchema,
  recordAdjustmentBodySchema,
  recordWasteBodySchema,
} from "../schemas/inventory-movement-schema";
import type {
  RecordAdjustmentBody,
  RecordWasteBody,
} from "../schemas/inventory-movement-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * The two direct ledger entry points. Both append one movement on the same
 * transaction as an `inventory.movement.recorded` event; the stock
 * projection refetches through the event stream's invalidation registry.
 * No list read exists — movements are projections behind `getStock` only.
 */
const INVENTORY_WASTE_PATH = "/v1/workspace/inventory/waste";

const INVENTORY_ADJUSTMENTS_PATH = "/v1/workspace/inventory/adjustments";

const movementResponseSchema = z.object({
  movement: inventoryMovementSchema,
});

type RecordWasteResponse = ApiJsonResponse<"recordWaste", 201>;
type RecordAdjustmentResponse = ApiJsonResponse<"recordAdjustment", 201>;

type RecordMovementErrorStatus = 400 | 401 | 403 | 404 | 409;

function getRecordMovementErrorStatus(
  error: unknown
): RecordMovementErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 409
  ) {
    return status;
  }

  return null;
}

/**
 * Appends a waste movement: the positive quantity depletes the
 * ingredient's stock, converted into its base unit through the
 * workspace's explicit conversions. 404 is a foreign ingredient; 409 is a
 * missing conversion for the requested unit pair.
 */
async function recordWaste(
  input: RecordWasteBody
): Promise<RecordWasteResponse> {
  const body = recordWasteBodySchema.parse(input);

  const { data } = await api.post(INVENTORY_WASTE_PATH, body);

  return movementResponseSchema.parse(data);
}

/**
 * Appends a signed manual_adjustment movement — the correction path for a
 * mistaken entry (the ledger is append-only; corrections are
 * counter-movements with a reason, never updates). 404 and 409 mean the
 * same as for waste.
 */
async function recordAdjustment(
  input: RecordAdjustmentBody
): Promise<RecordAdjustmentResponse> {
  const body = recordAdjustmentBodySchema.parse(input);

  const { data } = await api.post(INVENTORY_ADJUSTMENTS_PATH, body);

  return movementResponseSchema.parse(data);
}

export type {
  RecordAdjustmentBody,
  RecordAdjustmentResponse,
  RecordMovementErrorStatus,
  RecordWasteBody,
  RecordWasteResponse,
};
export {
  INVENTORY_ADJUSTMENTS_PATH,
  INVENTORY_WASTE_PATH,
  getRecordMovementErrorStatus,
  movementResponseSchema,
  recordAdjustment,
  recordWaste,
};
