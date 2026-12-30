import { isAxiosError } from "axios";
import { z } from "zod";

import {
  createPurchaseOrderBodySchema,
  purchaseOrderDetailSchema,
  purchaseOrderSummarySchema,
  receivePurchaseOrderBodySchema,
} from "../schemas/inventory-purchase-order-schema";
import type {
  CreatePurchaseOrderBody,
  ReceivePurchaseOrderBody,
} from "../schemas/inventory-purchase-order-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped purchase orders. Every call carries the tenant headers
 * injected by the axios interceptor (x-organization-id / x-workspace-id
 * from the active workspace). The list returns summaries only — lines ride
 * on the by-id read, keyed per order under the list path. There is no
 * update route: an order is fixed at creation and only moves through the
 * lifecycle transitions (send / receive / close / cancel).
 */
const INVENTORY_PURCHASE_ORDERS_PATH =
  "/v1/workspace/inventory/purchase-orders";

/** The per-order detail path, used as the dynamic query-key root. */
function getPurchaseOrderPath(purchaseOrderId: string): string {
  return `${INVENTORY_PURCHASE_ORDERS_PATH}/${purchaseOrderId}`;
}

const purchaseOrdersResponseSchema = z.object({
  purchaseOrders: z.array(purchaseOrderSummarySchema),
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
 * Lists the workspace's purchase orders, newest first, with supplier
 * names — no lines.
 */
async function getPurchaseOrders(): Promise<GetPurchaseOrdersResponse> {
  const { data } = await api.get(INVENTORY_PURCHASE_ORDERS_PATH);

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
  GetPurchaseOrdersResponse,
  ReceivePurchaseOrderResponse,
  SendPurchaseOrderResponse,
  TransitionPurchaseOrderErrorStatus,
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
  purchaseOrderResponseSchema,
  purchaseOrdersResponseSchema,
  receivePurchaseOrder,
  sendPurchaseOrder,
  transitionResponseSchema,
};
