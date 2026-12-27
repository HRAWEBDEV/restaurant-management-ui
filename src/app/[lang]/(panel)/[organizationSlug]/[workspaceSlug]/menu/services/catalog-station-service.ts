import { isAxiosError } from "axios";
import { z } from "zod";

import {
  catalogStationSchema,
  createStationBodySchema,
  reorderStationsBodySchema,
  updateStationBodySchema,
} from "../schemas/catalog-station-schema";
import type {
  CreateStationBody,
  ReorderStationsBody,
  UpdateStationBody,
} from "../schemas/catalog-station-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped catalog kitchen stations. Every call carries the tenant
 * headers injected by the axios interceptor (x-organization-id /
 * x-workspace-id from the active workspace) — no explicit ids are sent or
 * needed. The item form's read-only list lives in
 * `catalog-settings-service.ts`; this module owns the CRUD surface.
 */
const CATALOG_STATIONS_PATH = "/v1/workspace/catalog/stations";

const stationsResponseSchema = z.object({
  stations: z.array(catalogStationSchema),
});

const stationResponseSchema = z.object({
  station: catalogStationSchema.nullable(),
});

type GetStationsResponse = ApiJsonResponse<"getStations">;
type CreateStationResponse = ApiJsonResponse<"createStation", 201>;
type UpdateStationResponse = ApiJsonResponse<"updateStation">;
type DeleteStationResponse = ApiJsonResponse<"deleteStation">;

type GetStationsErrorStatus = 401 | 403;

function getStationsErrorStatus(
  error: unknown
): GetStationsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

async function getStations(): Promise<GetStationsResponse> {
  const { data } = await api.get(CATALOG_STATIONS_PATH);

  return stationsResponseSchema.parse(data);
}

type CreateStationErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreateStationErrorStatus(
  error: unknown
): CreateStationErrorStatus | null {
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

async function createStation(
  input: CreateStationBody
): Promise<CreateStationResponse> {
  const body = createStationBodySchema.parse(input);

  const { data } = await api.post(CATALOG_STATIONS_PATH, body);

  return stationResponseSchema.parse(data);
}

type UpdateStationErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateStationErrorStatus(
  error: unknown
): UpdateStationErrorStatus | null {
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
 * Updates a station's name and/or position. The batch `reorderStations`
 * endpoint is what drag ordering commits through; this route keeps the
 * position field for direct edits and stays what the engine's
 * default-station routing reads back.
 */
async function updateStation(
  stationId: string,
  input: UpdateStationBody
): Promise<UpdateStationResponse> {
  const body = updateStationBodySchema.parse(input);

  const { data } = await api.patch(
    `${CATALOG_STATIONS_PATH}/${stationId}`,
    body
  );

  return stationResponseSchema.parse(data);
}

type DeleteStationErrorStatus = 400 | 401 | 403 | 404;

function getDeleteStationErrorStatus(
  error: unknown
): DeleteStationErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return status;
  }

  return null;
}

/**
 * Hard-deletes the station (no archive state): menu items routed to it lose
 * their routing through the set-null foreign key.
 */
async function deleteStation(
  stationId: string
): Promise<DeleteStationResponse> {
  const { data } = await api.delete(`${CATALOG_STATIONS_PATH}/${stationId}`);

  return stationResponseSchema.parse(data);
}

type ReorderStationsErrorStatus = 400 | 401 | 403 | 409;

function getReorderStationsErrorStatus(
  error: unknown
): ReorderStationsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 403 || status === 409) {
    return status;
  }

  return null;
}

/**
 * Rewrites station positions from a full ordered id list — the engine
 * validates it against the workspace's *current* stations (every id exactly
 * once) and repositions 0..n-1 over that order; a stale view is rejected
 * with 409.
 */
async function reorderStations(
  input: ReorderStationsBody
): Promise<GetStationsResponse> {
  const body = reorderStationsBodySchema.parse(input);

  const { data } = await api.patch(`${CATALOG_STATIONS_PATH}/reorder`, body);

  return stationsResponseSchema.parse(data);
}

export type {
  CreateStationErrorStatus,
  CreateStationResponse,
  DeleteStationErrorStatus,
  DeleteStationResponse,
  GetStationsErrorStatus,
  GetStationsResponse,
  ReorderStationsBody,
  ReorderStationsErrorStatus,
  UpdateStationErrorStatus,
  UpdateStationResponse,
};
export {
  CATALOG_STATIONS_PATH,
  createStation,
  deleteStation,
  getCreateStationErrorStatus,
  getDeleteStationErrorStatus,
  getReorderStationsErrorStatus,
  getStations,
  getStationsErrorStatus,
  getUpdateStationErrorStatus,
  reorderStations,
  stationResponseSchema,
  stationsResponseSchema,
  updateStation,
};
