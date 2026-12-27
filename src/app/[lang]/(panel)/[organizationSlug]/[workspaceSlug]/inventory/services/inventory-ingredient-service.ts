import { isAxiosError } from "axios";
import { z } from "zod";

import {
  createIngredientBodySchema,
  inventoryIngredientSchema,
  updateIngredientBodySchema,
} from "../schemas/inventory-ingredient-schema";
import type {
  CreateIngredientBody,
  UpdateIngredientBody,
} from "../schemas/inventory-ingredient-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped inventory ingredients. Every call carries the tenant
 * headers injected by the axios interceptor (x-organization-id /
 * x-workspace-id from the active workspace) — no explicit ids are sent or
 * needed. The ingredient form's supplier select reads the workspace's
 * suppliers through the read-only fetch at the bottom of this module.
 */
const INVENTORY_INGREDIENTS_PATH = "/v1/workspace/inventory/ingredients";

const ingredientsResponseSchema = z.object({
  ingredients: z.array(inventoryIngredientSchema),
});

const ingredientResponseSchema = z.object({
  ingredient: inventoryIngredientSchema.nullable(),
});

type GetIngredientsResponse = ApiJsonResponse<"getIngredients">;
type CreateIngredientResponse = ApiJsonResponse<"createIngredient", 201>;
type UpdateIngredientResponse = ApiJsonResponse<"updateIngredient">;
type DeleteIngredientResponse = ApiJsonResponse<"deleteIngredient">;

type GetIngredientsErrorStatus = 401 | 403;

function getIngredientsErrorStatus(
  error: unknown
): GetIngredientsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

async function getIngredients(): Promise<GetIngredientsResponse> {
  const { data } = await api.get(INVENTORY_INGREDIENTS_PATH);

  return ingredientsResponseSchema.parse(data);
}

type CreateIngredientErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreateIngredientErrorStatus(
  error: unknown
): CreateIngredientErrorStatus | null {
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
 * Creates an ingredient. 409 is a used name; 404 means the referenced
 * supplier is not in this workspace.
 */
async function createIngredient(
  input: CreateIngredientBody
): Promise<CreateIngredientResponse> {
  const body = createIngredientBodySchema.parse(input);

  const { data } = await api.post(INVENTORY_INGREDIENTS_PATH, body);

  return ingredientResponseSchema.parse(data);
}

type UpdateIngredientErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateIngredientErrorStatus(
  error: unknown
): UpdateIngredientErrorStatus | null {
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
 * Updates an ingredient. 409 is a used name or a base-unit change while the
 * stock ledger holds movements for the ingredient (the ledger would have to
 * be reinterpreted wholesale); 404 covers the ingredient and a referenced
 * supplier that is not in this workspace.
 */
async function updateIngredient(
  ingredientId: string,
  input: UpdateIngredientBody
): Promise<UpdateIngredientResponse> {
  const body = updateIngredientBodySchema.parse(input);

  const { data } = await api.patch(
    `${INVENTORY_INGREDIENTS_PATH}/${ingredientId}`,
    body
  );

  return ingredientResponseSchema.parse(data);
}

type DeleteIngredientErrorStatus = 400 | 401 | 403 | 404;

function getDeleteIngredientErrorStatus(
  error: unknown
): DeleteIngredientErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return status;
  }

  return null;
}

/**
 * Deletes the ingredient when nothing references it (movements, recipe
 * lines, purchase order lines, count lines); otherwise the engine archives
 * it instead — the response's `isActive` flag tells which happened, so the
 * caller can toast "deleted" vs "archived". There is no 409 here.
 */
async function deleteIngredient(
  ingredientId: string
): Promise<DeleteIngredientResponse> {
  const { data } = await api.delete(
    `${INVENTORY_INGREDIENTS_PATH}/${ingredientId}`
  );

  return ingredientResponseSchema.parse(data);
}

/**
 * Read-only workspace suppliers for the ingredient form's supplier select —
 * the full supplier CRUD surface lands with its own page; this module only
 * needs the names.
 */
const INVENTORY_SUPPLIERS_PATH = "/v1/workspace/inventory/suppliers";

const suppliersResponseSchema = z.object({
  suppliers: z.array(
    z.object({
      id: z.uuid(),
      workspaceId: z.uuid(),
      name: z.string(),
      email: z.string().nullable(),
      phone: z.string().nullable(),
      notes: z.string().nullable(),
      isActive: z.boolean(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
  ),
});

type GetSuppliersResponse = ApiJsonResponse<"getSuppliers">;

async function getSuppliers(): Promise<GetSuppliersResponse> {
  const { data } = await api.get(INVENTORY_SUPPLIERS_PATH);

  return suppliersResponseSchema.parse(data);
}

export type {
  CreateIngredientErrorStatus,
  CreateIngredientResponse,
  DeleteIngredientErrorStatus,
  DeleteIngredientResponse,
  GetIngredientsErrorStatus,
  GetIngredientsResponse,
  GetSuppliersResponse,
  UpdateIngredientErrorStatus,
  UpdateIngredientResponse,
};
export {
  INVENTORY_INGREDIENTS_PATH,
  INVENTORY_SUPPLIERS_PATH,
  createIngredient,
  deleteIngredient,
  getCreateIngredientErrorStatus,
  getDeleteIngredientErrorStatus,
  getIngredients,
  getIngredientsErrorStatus,
  getSuppliers,
  getUpdateIngredientErrorStatus,
  ingredientResponseSchema,
  ingredientsResponseSchema,
  suppliersResponseSchema,
  updateIngredient,
};
