import { z } from "zod";

import { parseMinorUnits } from "@/lib/format-money";
import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's purchase order entity and its lifecycle. An order
 * moves through `draft → sent → received → closed`, and `draft`/`sent`
 * orders can still be cancelled. Only a draft can be edited — the update
 * PATCH rewrites its header fields and optionally replaces its lines.
 * Receiving is additive — `receivedQuantity` accumulates on the line until
 * the order closes, and over-receiving is allowed.
 */
const purchaseOrderStatusSchema = z.enum([
  "draft",
  "sent",
  "received",
  "closed",
  "cancelled",
]);

const purchaseOrderSummarySchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  supplierId: z.uuid(),
  status: purchaseOrderStatusSchema,
  expectedAt: z.string().nullable(),
  receivedAt: z.string().nullable(),
  reference: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  supplierName: z.string(),
});

const purchaseOrderLineSchema = z.object({
  id: z.uuid(),
  purchaseOrderId: z.uuid(),
  ingredientId: z.uuid(),
  quantity: z.number(),
  unit: z.string(),
  // Integer minor units of the workspace currency, per the line's unit.
  unitCost: z.number().int(),
  receivedQuantity: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const purchaseOrderDetailSchema = purchaseOrderSummarySchema.extend({
  lines: z.array(purchaseOrderLineSchema),
});

/**
 * The create body mirrors the generated OpenAPI optionality exactly: the
 * lines are the only required field bundle. `expectedAt` travels as an ISO
 * instant (or `null` when cleared); the per-line cost is an integer in
 * minor units of the line's unit.
 */
const purchaseOrderLineInputSchema = z.object({
  ingredientId: z.uuid(),
  quantity: z.number().positive(),
  unit: z.string().min(1).max(50),
  unitCost: z.number().int().min(0),
});

const createPurchaseOrderBodySchema = z.object({
  supplierId: z.uuid(),
  expectedAt: z.string().nullable().optional(),
  reference: z.string().min(1).max(100).nullable().optional(),
  lines: z.array(purchaseOrderLineInputSchema).min(1),
});

/**
 * The update body (draft orders only): every field optional, mirroring the
 * generated OpenAPI optionality exactly. When `lines` is present the
 * order's lines are replaced wholesale under create's validation; an
 * absent field keeps the stored one.
 */
const updatePurchaseOrderBodySchema = z.object({
  supplierId: z.uuid().optional(),
  expectedAt: z.string().nullable().optional(),
  reference: z.string().min(1).max(100).nullable().optional(),
  lines: z.array(purchaseOrderLineInputSchema).min(1).optional(),
});

/**
 * The receive body carries the *additional* amount received now per line
 * (in the line's ordered unit) — partial receives accumulate until the
 * order is closed.
 */
const receivePurchaseOrderBodySchema = z.object({
  lines: z
    .array(z.object({ lineId: z.uuid(), quantity: z.number().positive() }))
    .min(1),
});

/**
 * The purchase order form. Quantities are decimal strings parsed on
 * submit; the per-line cost is a decimal string parsed into integer minor
 * units through `parseMinorUnits` with the workspace's `minorUnits`.
 */
type PurchaseOrderFormValues = {
  supplierId: string;
  /** `""` when cleared, otherwise a plain `yyyy-MM-dd` date. */
  expectedAt: string;
  reference: string;
  lines: Array<{
    ingredientId: string;
    quantity: string;
    unit: string;
    unitCost: string;
  }>;
};

type PurchaseOrderFormMessages = {
  supplierRequired: string;
  linesMin: string;
  lineIngredientRequired: string;
  lineQuantityRequired: string;
  lineQuantityPositive: string;
  lineUnitRequired: string;
  lineUnitTooLong: string;
  lineCostInvalid: string;
  referenceTooLong: string;
};

/**
 * Parses a decimal quantity input. Empty or non-finite values are invalid.
 */
function parseDecimalQuantity(value: string): number | null {
  const trimmed = value.trim();

  if (trimmed === "") return null;

  const parsed = Number(trimmed);

  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Form schemas are built through a factory so validation messages come
 * from the dictionary, never from zod's English defaults. The per-line
 * cost validates through `parseMinorUnits` with the workspace's
 * `minorUnits`, so the same decimal-separator tolerance applies.
 */
function createPurchaseOrderFormSchema(
  messages: PurchaseOrderFormMessages,
  minorUnits: number
) {
  const lineSchema = z.object({
    ingredientId: z.string().min(1, messages.lineIngredientRequired),
    quantity: z
      .string()
      .refine((value) => parseDecimalQuantity(value) !== null, {
        message: messages.lineQuantityRequired,
      })
      .refine((value) => (parseDecimalQuantity(value) ?? 0) > 0, {
        message: messages.lineQuantityPositive,
      }),
    unit: z
      .string()
      .min(1, messages.lineUnitRequired)
      .max(50, messages.lineUnitTooLong),
    unitCost: z.string().refine(
      (value) => parseMinorUnits(value, minorUnits) !== null,
      { message: messages.lineCostInvalid }
    ),
  });

  return z.object({
    supplierId: z.string().min(1, messages.supplierRequired),
    expectedAt: z.string(),
    reference: z.string().max(100, messages.referenceTooLong),
    lines: z.array(lineSchema).min(1, messages.linesMin),
  });
}

/**
 * The receive form. One row per order line; an empty quantity means
 * "nothing received now for this line", so the array-level rule only
 * demands at least one positive entry.
 */
type ReceiveFormValues = {
  lines: Array<{ lineId: string; quantity: string }>;
};

type ReceiveFormMessages = {
  quantityRequired: string;
  quantityPositive: string;
  linesMin: string;
};

function createReceiveFormSchema(messages: ReceiveFormMessages) {
  return z.object({
    lines: z
      .array(
        z.object({
          lineId: z.string(),
          quantity: z
            .string()
            .refine(
              (value) =>
                parseDecimalQuantity(value) === null ||
                parseDecimalQuantity(value)! > 0,
              { message: messages.quantityPositive }
            ),
        })
      )
      .refine(
        (rows) =>
          rows.some((row) => (parseDecimalQuantity(row.quantity) ?? 0) > 0),
        { message: messages.linesMin }
      ),
  });
}

type PurchaseOrderStatus = z.infer<typeof purchaseOrderStatusSchema>;
type PurchaseOrderSummary = ApiJsonResponse<
  "getPurchaseOrders"
>["purchaseOrders"][number];
type PurchaseOrderLine = z.infer<typeof purchaseOrderLineSchema>;
type PurchaseOrderDetail = NonNullable<
  ApiJsonResponse<"getPurchaseOrder">["purchaseOrder"]
>;
type CreatePurchaseOrderBody = ApiRequestBody<"createPurchaseOrder">;
type UpdatePurchaseOrderBody = ApiRequestBody<"updatePurchaseOrder">;
type ReceivePurchaseOrderBody = ApiRequestBody<"receivePurchaseOrder">;

export {
  createPurchaseOrderBodySchema,
  createPurchaseOrderFormSchema,
  createReceiveFormSchema,
  purchaseOrderDetailSchema,
  purchaseOrderLineSchema,
  purchaseOrderStatusSchema,
  purchaseOrderSummarySchema,
  receivePurchaseOrderBodySchema,
  updatePurchaseOrderBodySchema,
};
export type {
  CreatePurchaseOrderBody,
  PurchaseOrderDetail,
  PurchaseOrderFormMessages,
  PurchaseOrderFormValues,
  PurchaseOrderLine,
  PurchaseOrderStatus,
  PurchaseOrderSummary,
  ReceiveFormMessages,
  ReceiveFormValues,
  ReceivePurchaseOrderBody,
  UpdatePurchaseOrderBody,
};
