import { isAxiosError } from "axios";
import { z } from "zod";

import {
  createSupplierBodySchema,
  inventorySupplierSchema,
  updateSupplierBodySchema,
} from "../schemas/inventory-supplier-schema";
import type {
  CreateSupplierBody,
  UpdateSupplierBody,
} from "../schemas/inventory-supplier-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped inventory suppliers. Every call carries the tenant
 * headers injected by the axios interceptor (x-organization-id /
 * x-workspace-id from the active workspace) — no explicit ids are sent or
 * needed. There is no delete route: purchase orders keep addressing a
 * supplier, so removal means deactivating through the update body's
 * `isActive` flag. The ingredient form's supplier select reads through
 * `getSuppliers` here too (one cache key serves both).
 */
const INVENTORY_SUPPLIERS_PATH = "/v1/workspace/inventory/suppliers";

const suppliersResponseSchema = z.object({
  suppliers: z.array(inventorySupplierSchema),
});

const supplierResponseSchema = z.object({
  supplier: inventorySupplierSchema.nullable(),
});

type GetSuppliersResponse = ApiJsonResponse<"getSuppliers">;
type CreateSupplierResponse = ApiJsonResponse<"createSupplier", 201>;
type UpdateSupplierResponse = ApiJsonResponse<"updateSupplier">;

type GetSuppliersErrorStatus = 401 | 403;

function getSuppliersErrorStatus(
  error: unknown
): GetSuppliersErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

/**
 * Lists the workspace's suppliers, name ordered, archived included.
 */
async function getSuppliers(): Promise<GetSuppliersResponse> {
  const { data } = await api.get(INVENTORY_SUPPLIERS_PATH);

  return suppliersResponseSchema.parse(data);
}

type CreateSupplierErrorStatus = 400 | 401 | 403 | 409;

function getCreateSupplierErrorStatus(
  error: unknown
): CreateSupplierErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 409
  ) {
    return status;
  }

  return null;
}

/**
 * Creates a supplier. 409 is a used name.
 */
async function createSupplier(
  input: CreateSupplierBody
): Promise<CreateSupplierResponse> {
  const body = createSupplierBodySchema.parse(input);

  const { data } = await api.post(INVENTORY_SUPPLIERS_PATH, body);

  return supplierResponseSchema.parse(data);
}

type UpdateSupplierErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateSupplierErrorStatus(
  error: unknown
): UpdateSupplierErrorStatus | null {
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
 * Updates a supplier's name/contact/notes and/or the active flag — the
 * deactivate path. 409 is a used name; 404 when the supplier is not in
 * this workspace.
 */
async function updateSupplier(
  supplierId: string,
  input: UpdateSupplierBody
): Promise<UpdateSupplierResponse> {
  const body = updateSupplierBodySchema.parse(input);

  const { data } = await api.patch(
    `${INVENTORY_SUPPLIERS_PATH}/${supplierId}`,
    body
  );

  return supplierResponseSchema.parse(data);
}

export type {
  CreateSupplierErrorStatus,
  CreateSupplierResponse,
  GetSuppliersErrorStatus,
  GetSuppliersResponse,
  UpdateSupplierErrorStatus,
  UpdateSupplierResponse,
};
export {
  INVENTORY_SUPPLIERS_PATH,
  createSupplier,
  getCreateSupplierErrorStatus,
  getSuppliers,
  getSuppliersErrorStatus,
  getUpdateSupplierErrorStatus,
  supplierResponseSchema,
  suppliersResponseSchema,
  updateSupplier,
};
