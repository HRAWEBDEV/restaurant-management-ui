import { isAxiosError } from "axios";
import { z } from "zod";

import {
  createRecipeBodySchema,
  recipeDetailSchema,
  recipeSummarySchema,
  updateRecipeBodySchema,
} from "../schemas/inventory-recipe-schema";
import type {
  CreateRecipeBody,
  UpdateRecipeBody,
} from "../schemas/inventory-recipe-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped recipe versions. Every call carries the tenant headers
 * injected by the axios interceptor (x-organization-id / x-workspace-id
 * from the active workspace) — no explicit ids are sent or needed.
 *
 * The list read without a menuItemId answers the workspace's current
 * versions only (every item/variant scope, item-name ordered); with a
 * menuItemId it answers every version of that item's scopes, newest
 * first. Revisions insert the next version — nothing is ever mutated in
 * place and there is no delete route: versions are immutable history.
 */
const INVENTORY_RECIPES_PATH = "/v1/workspace/inventory/recipes";

const recipesResponseSchema = z.object({
  recipes: z.array(recipeSummarySchema),
});

const recipeResponseSchema = z.object({
  recipe: recipeDetailSchema.nullable(),
});

const getRecipesQuerySchema = z.object({
  menuItemId: z.uuid().optional(),
  variantId: z.uuid().optional(),
});

const getRecipeQuerySchema = z.object({
  version: z.coerce.number().int().positive().optional(),
});

type GetRecipesQuery = z.infer<typeof getRecipesQuerySchema>;
type GetRecipeQuery = z.infer<typeof getRecipeQuerySchema>;

type GetRecipesResponse = ApiJsonResponse<"getRecipes">;
type GetRecipeResponse = ApiJsonResponse<"getRecipe">;
type CreateRecipeResponse = ApiJsonResponse<"createRecipe", 201>;
type UpdateRecipeResponse = ApiJsonResponse<"updateRecipe">;

type GetRecipesErrorStatus = 401 | 403;
type GetRecipeErrorStatus = 400 | 401 | 403 | 404;
type CreateRecipeErrorStatus = 400 | 401 | 403 | 404 | 409;
type UpdateRecipeErrorStatus = 400 | 401 | 403 | 404 | 409;

function getAxiosErrorStatus(
  error: unknown,
  statuses: readonly number[]
): number | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status !== undefined && statuses.includes(status)) return status;

  return null;
}

function getRecipesErrorStatus(error: unknown): GetRecipesErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

function getRecipeErrorStatus(error: unknown): GetRecipeErrorStatus | null {
  const status = getAxiosErrorStatus(error, [400, 401, 403, 404]);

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

function getCreateRecipeErrorStatus(
  error: unknown
): CreateRecipeErrorStatus | null {
  const status = getAxiosErrorStatus(error, [400, 401, 403, 404, 409]);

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

function getUpdateRecipeErrorStatus(
  error: unknown
): UpdateRecipeErrorStatus | null {
  return getCreateRecipeErrorStatus(error);
}

/**
 * The engine's list read. Without filters: the workspace's current
 * versions only. With `menuItemId`: every version of that item's recipe
 * scopes (variantId narrows to one scope), newest version first.
 */
async function getRecipes(
  query: GetRecipesQuery = {}
): Promise<GetRecipesResponse> {
  const parsed = getRecipesQuerySchema.parse(query);

  const searchParams: Record<string, string> = {};

  if (parsed.menuItemId !== undefined) {
    searchParams.menuItemId = parsed.menuItemId;
  }

  if (parsed.variantId !== undefined) {
    searchParams.variantId = parsed.variantId;
  }

  const { data } = await api.get(INVENTORY_RECIPES_PATH, {
    params: searchParams,
  });

  return recipesResponseSchema.parse(data);
}

/**
 * One recipe version with its BOM lines. With `version`, the addressed
 * row's scope is read at that version instead — the history read.
 */
async function getRecipe(
  recipeId: string,
  query: GetRecipeQuery = {}
): Promise<GetRecipeResponse> {
  const parsed = getRecipeQuerySchema.parse(query);

  const { data } = await api.get(`${INVENTORY_RECIPES_PATH}/${recipeId}`, {
    params:
      parsed.version !== undefined ? { version: parsed.version } : undefined,
  });

  return recipeResponseSchema.parse(data);
}

/**
 * Creates the next recipe version for the item/variant scope (version =
 * max + 1, `is_current` flips from the previous current row). A 409 means
 * either a duplicate line ingredient or a line unit without a declared
 * conversion to the ingredient's base unit.
 */
async function createRecipe(
  input: CreateRecipeBody
): Promise<CreateRecipeResponse> {
  const body = createRecipeBodySchema.parse(input);

  const { data } = await api.post(INVENTORY_RECIPES_PATH, body);

  return recipeResponseSchema.parse(data);
}

/**
 * Revises a recipe — inserts the next version of the addressed row's
 * scope. The engine resolves the item/variant scope from the addressed
 * row, so a revision never moves it. Error semantics match create.
 */
async function updateRecipe(
  recipeId: string,
  input: UpdateRecipeBody
): Promise<UpdateRecipeResponse> {
  const body = updateRecipeBodySchema.parse(input);

  const { data } = await api.patch(
    `${INVENTORY_RECIPES_PATH}/${recipeId}`,
    body
  );

  return recipeResponseSchema.parse(data);
}

export type {
  CreateRecipeErrorStatus,
  CreateRecipeResponse,
  GetRecipeErrorStatus,
  GetRecipeResponse,
  GetRecipesErrorStatus,
  GetRecipesQuery,
  GetRecipesResponse,
  UpdateRecipeErrorStatus,
  UpdateRecipeResponse,
};
export {
  INVENTORY_RECIPES_PATH,
  createRecipe,
  getCreateRecipeErrorStatus,
  getRecipe,
  getRecipeErrorStatus,
  getRecipes,
  getRecipesErrorStatus,
  getUpdateRecipeErrorStatus,
  recipesResponseSchema,
  recipeResponseSchema,
  updateRecipe,
};
