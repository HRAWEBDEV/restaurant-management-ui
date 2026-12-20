import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's catalog category entity. The shape is the generated
 * OpenAPI response of the category operations; the zod schema stays as the
 * runtime validation layer for the services in this feature.
 */
const catalogCategorySchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  position: z.number().int().min(0),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createCategoryBodySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
});

const updateCategoryBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

const reorderCategoriesBodySchema = z.object({
  categoryIds: z.array(z.uuid()),
});

/**
 * The category form. Fields match the engine's create/update bodies; the
 * name is the only required input (1–100 chars, engine rejects duplicates
 * with 409). An empty description means "cleared" and is sent as `null`.
 */
const categoryFormSchema = z.object({
  name: z.string(),
  description: z.string(),
});

type CategoryFormMessages = {
  nameRequired: string;
  nameTooLong: string;
};

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults.
 */
function createCategoryFormSchema(messages: CategoryFormMessages) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    description: z.string(),
  });
}

type CatalogCategory = ApiJsonResponse<"getCategories">["categories"][number];
type CreateCategoryBody = ApiRequestBody<"createCategory">;
type UpdateCategoryBody = ApiRequestBody<"updateCategory">;
type ReorderCategoriesBody = ApiRequestBody<"reorderCategories">;
type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export { catalogCategorySchema, createCategoryBodySchema, createCategoryFormSchema, categoryFormSchema, reorderCategoriesBodySchema, updateCategoryBodySchema };
export type { CatalogCategory, CategoryFormMessages, CategoryFormValues, CreateCategoryBody, ReorderCategoriesBody, UpdateCategoryBody };
