import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's inventory supplier entity. Suppliers are never
 * hard-deleted through the API — purchase orders keep addressing them, so
 * "deleting" means deactivating (`isActive: false`) through the update
 * route. A no-change PATCH returns the current row without an audit row.
 */
const inventorySupplierSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  notes: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createSupplierBodySchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email().max(255).nullable().optional(),
  phone: z.string().min(1).max(50).nullable().optional(),
  notes: z.string().nullable().optional(),
});

const updateSupplierBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().max(255).nullable().optional(),
  phone: z.string().min(1).max(50).nullable().optional(),
  notes: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

/**
 * The supplier form. The optional contact fields are plain strings — an
 * empty value means "cleared" and is sent as `null`.
 */
type SupplierFormValues = {
  name: string;
  email: string;
  phone: string;
  notes: string;
};

type SupplierFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  emailInvalid: string;
  phoneTooLong: string;
};

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults.
 */
function createSupplierFormSchema(messages: SupplierFormMessages) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    email: z
      .string()
      .refine(
        (value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
        { message: messages.emailInvalid },
      ),
    phone: z.string().refine((value) => value.length <= 50, {
      message: messages.phoneTooLong,
    }),
    notes: z.string(),
  });
}

type InventorySupplier =
  ApiJsonResponse<"getSuppliers">["suppliers"][number];
type CreateSupplierBody = ApiRequestBody<"createSupplier">;
type UpdateSupplierBody = ApiRequestBody<"updateSupplier">;

export {
  createSupplierBodySchema,
  createSupplierFormSchema,
  inventorySupplierSchema,
  updateSupplierBodySchema,
};
export type {
  CreateSupplierBody,
  InventorySupplier,
  SupplierFormMessages,
  SupplierFormValues,
  UpdateSupplierBody,
};
