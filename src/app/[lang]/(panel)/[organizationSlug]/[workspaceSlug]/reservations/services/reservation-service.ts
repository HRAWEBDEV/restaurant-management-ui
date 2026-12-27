import { isAxiosError } from "axios";
import { z } from "zod";

import {
  createReservationBodySchema,
  reservationSchema,
  seatReservationBodySchema,
  updateReservationBodySchema,
} from "../schemas/reservation-schema";
import type {
  CreateReservationBody,
  UpdateReservationBody,
} from "../schemas/reservation-schema";
import type {
  SeatReservationBody,
} from "../schemas/reservation-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped reservations. Every call carries the tenant headers
 * injected by the axios interceptor (x-organization-id / x-workspace-id
 * from the active workspace) — no explicit ids are sent or needed.
 */
const RESERVATIONS_PATH = "/v1/workspace/floor/reservations";

const reservationsResponseSchema = z.object({
  reservations: z.array(reservationSchema),
});

const reservationResponseSchema = z.object({
  reservation: reservationSchema.nullable(),
});

type GetReservationsResponse = ApiJsonResponse<"getReservations">;type CreateReservationResponse = ApiJsonResponse<"createReservation", 201>;
type UpdateReservationResponse = ApiJsonResponse<"updateReservation">;
type DeleteReservationResponse = ApiJsonResponse<"deleteReservation">;
type SeatReservationResponse = ApiJsonResponse<"seatReservation">;

type GetReservationsErrorStatus = 401 | 403;

function getReservationsErrorStatus(
  error: unknown
): GetReservationsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

type CreateReservationErrorStatus = 400 | 401 | 403 | 404;

function getCreateReservationErrorStatus(
  error: unknown
): CreateReservationErrorStatus | null {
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

type UpdateReservationErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateReservationErrorStatus(
  error: unknown
): UpdateReservationErrorStatus | null {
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

type DeleteReservationErrorStatus = 401 | 403 | 404;

function getDeleteReservationErrorStatus(
  error: unknown
): DeleteReservationErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403 || status === 404) return status;

  return null;
}

type SeatReservationErrorStatus = 400 | 401 | 403 | 404 | 409;

function getSeatReservationErrorStatus(
  error: unknown
): SeatReservationErrorStatus | null {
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
 * The engine returns the workspace's reservations earliest scheduled first;
 * the list is a flat array (no pagination).
 */
async function getReservations(): Promise<GetReservationsResponse> {
  const { data } = await api.get(RESERVATIONS_PATH);

  return reservationsResponseSchema.parse(data);
}

async function createReservation(
  input: CreateReservationBody
): Promise<CreateReservationResponse> {
  const body = createReservationBodySchema.parse(input);

  const { data } = await api.post(RESERVATIONS_PATH, body);

  return reservationResponseSchema.parse(data);
}

/**
 * Detail edits and lifecycle transitions ride the same patch. The status
 * field only accepts confirmed / cancelled / no_show — seating happens
 * exclusively through `seatReservation`, and terminal reservations reject
 * every change with a 409.
 */
async function updateReservation(
  reservationId: string,
  input: UpdateReservationBody
): Promise<UpdateReservationResponse> {
  const body = updateReservationBodySchema.parse(input);

  const { data } = await api.patch(
    `${RESERVATIONS_PATH}/${reservationId}`,
    body
  );

  return reservationResponseSchema.parse(data);
}

/**
 * Deletes the planning record permanently (hard delete, not an archive).
 */
async function deleteReservation(
  reservationId: string
): Promise<DeleteReservationResponse> {
  const { data } = await api.delete(`${RESERVATIONS_PATH}/${reservationId}`);

  return reservationResponseSchema.parse(data);
}

/**
 * Seats the reservation at a free, active, unmerged table and runs the
 * table's free -> seated edge on the same transaction. A table below the
 * party size needs `overrideCapacity` with a mandatory reason.
 */
async function seatReservation(
  reservationId: string,
  input: SeatReservationBody
): Promise<SeatReservationResponse> {
  const body = seatReservationBodySchema.parse(input);

  const { data } = await api.post(
    `${RESERVATIONS_PATH}/${reservationId}/seat`,
    body
  );

  return reservationResponseSchema.parse(data);
}

export type {
  CreateReservationErrorStatus,
  CreateReservationResponse,
  DeleteReservationErrorStatus,
  DeleteReservationResponse,
  GetReservationsErrorStatus,
  GetReservationsResponse,
  SeatReservationErrorStatus,
  SeatReservationResponse,
  UpdateReservationErrorStatus,
  UpdateReservationResponse,
};
export {
  RESERVATIONS_PATH,
  createReservation,
  deleteReservation,
  getCreateReservationErrorStatus,
  getDeleteReservationErrorStatus,
  getReservations,
  getReservationsErrorStatus,
  getSeatReservationErrorStatus,
  getUpdateReservationErrorStatus,
  reservationResponseSchema,
  reservationsResponseSchema,
  seatReservation,
  updateReservation,
};
