import { isAxiosError } from "axios";
import { z } from "zod";

import {
  createConversionBodySchema,
  inventoryConversionSchema,
  systemConversionsResponseSchema,
} from "../schemas/inventory-conversion-schema";
import type {
  CreateConversionBody,
} from "../schemas/inventory-conversion-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped explicit unit conversions (the ingredient domain's
 * config). 1 from-unit = factor to-unit, exact direction only. Create,
 * delete and the system seed are ingredient-domain config — they require
 * `inventory:ingredient:update`, never write events, and write their own
 * audit rows. There is no update route: a wrong factor is deleted and
 * re-declared.
 */
const INVENTORY_CONVERSIONS_PATH = "/v1/workspace/inventory/unit-conversions";

const conversionsResponseSchema = z.object({
  conversions: z.array(inventoryConversionSchema),
});

const conversionResponseSchema = z.object({
  conversion: inventoryConversionSchema.nullable(),
});

type GetConversionsResponse = ApiJsonResponse<"getConversions">;
type CreateConversionResponse = ApiJsonResponse<"createConversion", 201>;
type DeleteConversionResponse = ApiJsonResponse<"deleteConversion">;

type GetConversionsErrorStatus = 401 | 403;

function getConversionsErrorStatus(
  error: unknown
): GetConversionsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

/**
 * Lists the workspace's explicit conversions, from-unit first.
 */
async function getConversions(): Promise<GetConversionsResponse> {
  const { data } = await api.get(INVENTORY_CONVERSIONS_PATH);

  return conversionsResponseSchema.parse(data);
}

type CreateConversionErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreateConversionErrorStatus(
  error: unknown
): CreateConversionErrorStatus | null {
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
 * Declares a conversion. 400 is a unit converting to itself (identity is
 * implicit); 409 is a pair already declared in the workspace.
 */
async function createConversion(
  input: CreateConversionBody
): Promise<CreateConversionResponse> {
  const body = createConversionBodySchema.parse(input);

  const { data } = await api.post(INVENTORY_CONVERSIONS_PATH, body);

  return conversionResponseSchema.parse(data);
}

type DeleteConversionErrorStatus = 400 | 401 | 403 | 404;

function getDeleteConversionErrorStatus(
  error: unknown
): DeleteConversionErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return status;
  }

  return null;
}

/**
 * Deletes the conversion row. Movements already recorded stay normalized
 * (the ledger converts at write time), but future quantities in the deleted
 * unit pair are rejected until a replacement is declared.
 */
async function deleteConversion(
  conversionId: string
): Promise<DeleteConversionResponse> {
  const { data } = await api.delete(
    `${INVENTORY_CONVERSIONS_PATH}/${conversionId}`
  );

  return conversionResponseSchema.parse(data);
}

/**
 * Bulk-adds the curated system unit families into the workspace. Safe to
 * run repeatedly — already-declared pairs are skipped, never rewritten. The
 * `{ added, skipped, total }` shape is validated by the schema module's
 * `systemConversionsResponseSchema`.
 */

type AddSystemUnitConversionResponse =
  ApiJsonResponse<"addSystemUnitConversion">;

type AddSystemUnitConversionErrorStatus = 401 | 403 | 404;

function getAddSystemUnitConversionErrorStatus(
  error: unknown
): AddSystemUnitConversionErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403 || status === 404) return status;

  return null;
}

/**
 * Bulk-adds the curated system unit families into the workspace. Safe to
 * run repeatedly — already-declared pairs are skipped, never rewritten.
 */
async function addSystemUnitConversion(): Promise<AddSystemUnitConversionResponse> {
  const { data } = await api.post(`${INVENTORY_CONVERSIONS_PATH}/system`);

  return systemConversionsResponseSchema.parse(data);
}

export type {
  AddSystemUnitConversionErrorStatus,
  AddSystemUnitConversionResponse,
  CreateConversionErrorStatus,
  CreateConversionResponse,
  DeleteConversionErrorStatus,
  DeleteConversionResponse,
  GetConversionsErrorStatus,
  GetConversionsResponse,
};
export {
  INVENTORY_CONVERSIONS_PATH,
  addSystemUnitConversion,
  conversionResponseSchema,
  conversionsResponseSchema,
  createConversion,
  deleteConversion,
  getAddSystemUnitConversionErrorStatus,
  getConversions,
  getConversionsErrorStatus,
  getCreateConversionErrorStatus,
  getDeleteConversionErrorStatus,
  systemConversionsResponseSchema,
};
