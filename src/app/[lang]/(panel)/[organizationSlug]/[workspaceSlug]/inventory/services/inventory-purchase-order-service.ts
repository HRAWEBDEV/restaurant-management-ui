import { isAxiosError } from "axios";
import { z } from "zod";

import type {
  CreatePurchaseOrderBody,
  PurchaseOrderStatus,
  ReceivePurchaseOrderBody,
  UpdatePurchaseOrderBody,
} from "../schemas/inventory-purchase-order-schema";
import {
  createPurchaseOrderBodySchema,
  purchaseOrderDetailSchema,
  purchaseOrderSummarySchema,
  receivePurchaseOrderBodySchema,
  updatePurchaseOrderBodySchema,
} from "../schemas/inventory-purchase-order-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped purchase orders. Every call carries the tenant headers
 * injected by the axios interceptor (x-organization-id / x-workspace-id
 * from the active workspace). The list returns a paginated page of
 * summaries only — lines ride on the by-id read, keyed per order under the
 * list path. A draft can still be edited through the update PATCH; after
 * that the order only moves through the lifecycle transitions (send /
 * receive / close / cancel).
 */
const INVENTORY_PURCHASE_ORDERS_PATH =
  "/v1/workspace/inventory/purchase-orders";

/** The per-order detail path, used as the dynamic query-key root. */
function getPurchaseOrderPath(purchaseOrderId: string): string {
  return `${INVENTORY_PURCHASE_ORDERS_PATH}/${purchaseOrderId}`;
}

/**
 * The list's server filters and page, mirroring the engine's query
 * parameters. `expectedFrom`/`expectedTo` travel as ISO instants; the
 * empty-value fields are dropped by axios (never serialized).
 */
type GetPurchaseOrdersQuery = {
  status?: PurchaseOrderStatus;
  supplierId?: string;
  supplierName?: string;
  expectedFrom?: string;
  expectedTo?: string;
  limit: number;
  offset: number;
};

const purchaseOrdersResponseSchema = z.object({
  purchaseOrders: z.array(purchaseOrderSummarySchema),
  // The unpaginated match count, for page math on the client.
  total: z.number().int().min(0),
});

const purchaseOrderResponseSchema = z.object({
  purchaseOrder: purchaseOrderDetailSchema.nullable(),
});

const transitionResponseSchema = z.object({
  purchaseOrder: purchaseOrderSummarySchema.nullable(),
});

type GetPurchaseOrdersResponse = ApiJsonResponse<"getPurchaseOrders">;
type CreatePurchaseOrderResponse = ApiJsonResponse<
  "createPurchaseOrder",
  201
>;
type UpdatePurchaseOrderResponse = ApiJsonResponse<
  "updatePurchaseOrder"
>;
type GetPurchaseOrderResponse = ApiJsonResponse<"getPurchaseOrder">;
type SendPurchaseOrderResponse = ApiJsonResponse<"sendPurchaseOrder">;
type ReceivePurchaseOrderResponse = ApiJsonResponse<
  "receivePurchaseOrder"
>;
type ClosePurchaseOrderResponse = ApiJsonResponse<"closePurchaseOrder">;
type CancelPurchaseOrderResponse = ApiJsonResponse<
  "cancelPurchaseOrder"
>;

type GetPurchaseOrdersErrorStatus = 401 | 403;

function getPurchaseOrdersErrorStatus(
  error: unknown
): GetPurchaseOrdersErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

type CreatePurchaseOrderErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreatePurchaseOrderErrorStatus(
  error: unknown
): CreatePurchaseOrderErrorStatus | null {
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

type UpdatePurchaseOrderErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdatePurchaseOrderErrorStatus(
  error: unknown
): UpdatePurchaseOrderErrorStatus | null {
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

type GetPurchaseOrderErrorStatus = 400 | 401 | 403 | 404;

function getPurchaseOrderErrorStatus(
  error: unknown
): GetPurchaseOrderErrorStatus | null {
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

type TransitionPurchaseOrderErrorStatus = 400 | 401 | 403 | 404 | 409;

function getTransitionPurchaseOrderErrorStatus(
  error: unknown
): TransitionPurchaseOrderErrorStatus | null {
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
 * Lists a page of the workspace's purchase orders, newest first, with
 * supplier names — no lines. `total` is the unpaginated match count; the
 * empty-value query fields are dropped by axios, so an unset filter never
 * reaches the wire.
 */
async function getPurchaseOrders(
  query: GetPurchaseOrdersQuery
): Promise<GetPurchaseOrdersResponse> {
  const { data } = await api.get(INVENTORY_PURCHASE_ORDERS_PATH, {
    params: query,
  });

  return purchaseOrdersResponseSchema.parse(data);
}

/**
 * Creates a draft purchase order. 409 is a duplicate line ingredient or a
 * line unit without a declared conversion to the ingredient's base unit;
 * 404 is a supplier or ingredient unknown in this workspace.
 */
async function createPurchaseOrder(
  input: CreatePurchaseOrderBody
): Promise<CreatePurchaseOrderResponse> {
  const body = createPurchaseOrderBodySchema.parse(input);

  const { data } = await api.post(INVENTORY_PURCHASE_ORDERS_PATH, body);

  return purchaseOrderResponseSchema.parse(data);
}

/**
 * Edits a draft purchase order: the header fields, and the lines when
 * `lines` is present (replaced wholesale under create's validation). 409
 * covers a non-draft order, a duplicate line ingredient and a missing
 * conversion; 404 is an unknown order, supplier or ingredient in this
 * workspace.
 */
async function updatePurchaseOrder(
  purchaseOrderId: string,
  input: UpdatePurchaseOrderBody
): Promise<UpdatePurchaseOrderResponse> {
  const body = updatePurchaseOrderBodySchema.parse(input);

  const { data } = await api.patch(getPurchaseOrderPath(purchaseOrderId), body);

  return purchaseOrderResponseSchema.parse(data);
}

/**
 * Reads a purchase order with its lines. 404 also covers foreign
 * workspaces — they are indistinguishable from missing orders.
 */
async function getPurchaseOrder(
  purchaseOrderId: string
): Promise<GetPurchaseOrderResponse> {
  const { data } = await api.get(getPurchaseOrderPath(purchaseOrderId));

  return purchaseOrderResponseSchema.parse(data);
}

/**
 * Moves a draft order to sent. 409 when the order is not in a status that
 * can move to sent.
 */
async function sendPurchaseOrder(
  purchaseOrderId: string
): Promise<SendPurchaseOrderResponse> {
  const { data } = await api.post(
    `${getPurchaseOrderPath(purchaseOrderId)}/send`
  );

  return transitionResponseSchema.parse(data);
}

/**
 * Records goods received — the additional amount now, per line, in the
 * line's ordered unit. Allowed while the order is sent or received; the
 * first receive stamps `receivedAt`. 409 when the order cannot receive
 * (a draft must be sent first), 404 when a line is not part of the order.
 */
async function receivePurchaseOrder(
  purchaseOrderId: string,
  input: ReceivePurchaseOrderBody
): Promise<ReceivePurchaseOrderResponse> {
  const body = receivePurchaseOrderBodySchema.parse(input);

  const { data } = await api.post(
    `${getPurchaseOrderPath(purchaseOrderId)}/receive`,
    body
  );

  return purchaseOrderResponseSchema.parse(data);
}

/**
 * Closes a received order — the bookkeeping end state; further receives
 * are refused after it. 409 when the order is not received.
 */
async function closePurchaseOrder(
  purchaseOrderId: string
): Promise<ClosePurchaseOrderResponse> {
  const { data } = await api.post(
    `${getPurchaseOrderPath(purchaseOrderId)}/close`
  );

  return transitionResponseSchema.parse(data);
}

/**
 * Cancels a draft or sent order — never one already receiving goods.
 * 409 when the order is in any other status.
 */
async function cancelPurchaseOrder(
  purchaseOrderId: string
): Promise<CancelPurchaseOrderResponse> {
  const { data } = await api.post(
    `${getPurchaseOrderPath(purchaseOrderId)}/cancel`
  );

  return transitionResponseSchema.parse(data);
}

export type {
  CancelPurchaseOrderResponse,
  ClosePurchaseOrderResponse,
  CreatePurchaseOrderErrorStatus,
  CreatePurchaseOrderResponse,
  GetPurchaseOrderErrorStatus,
  GetPurchaseOrderResponse,
  GetPurchaseOrdersErrorStatus,
  GetPurchaseOrdersQuery,
  GetPurchaseOrdersResponse,
  ReceivePurchaseOrderResponse,
  SendPurchaseOrderResponse,
  TransitionPurchaseOrderErrorStatus,
  UpdatePurchaseOrderBody,
  UpdatePurchaseOrderErrorStatus,
  UpdatePurchaseOrderResponse,
};
export {
  INVENTORY_PURCHASE_ORDERS_PATH,
  cancelPurchaseOrder,
  closePurchaseOrder,
  createPurchaseOrder,
  getCreatePurchaseOrderErrorStatus,
  getPurchaseOrder,
  getPurchaseOrderErrorStatus,
  getPurchaseOrderPath,
  getPurchaseOrders,
  getPurchaseOrdersErrorStatus,
  getTransitionPurchaseOrderErrorStatus,
  getUpdatePurchaseOrderErrorStatus,
  purchaseOrderResponseSchema,
  purchaseOrdersResponseSchema,
  receivePurchaseOrder,
  sendPurchaseOrder,
  transitionResponseSchema,
  updatePurchaseOrder,
};
