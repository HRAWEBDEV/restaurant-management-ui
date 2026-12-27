import { isAxiosError } from "axios";

import {
  stationsResponseSchema,
  taxClassesResponseSchema,
} from "../schemas/catalog-settings-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Read-only catalog settings consumed by the item form (the workspace's tax
 * classes and kitchen stations). CRUD on stations lives in
 * `catalog-station-service.ts` — this module only reads what the form needs.
 */
const CATALOG_TAX_CLASSES_PATH = "/v1/workspace/catalog/tax-classes";
const CATALOG_STATIONS_PATH = "/v1/workspace/catalog/stations";

type GetTaxClassesResponse = ApiJsonResponse<"getTaxClasses">;
type GetStationsResponse = ApiJsonResponse<"getStations">;

type GetTaxClassesErrorStatus = 401 | 403;
type GetStationsErrorStatus = 401 | 403;

function getErrorStatus(error: unknown, statuses: readonly number[]) {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status !== undefined && statuses.includes(status)) return status;

  return null;
}

function getTaxClassesErrorStatus(error: unknown): GetTaxClassesErrorStatus | null {
  return getErrorStatus(error, [401, 403]) as GetTaxClassesErrorStatus | null;
}

function getStationsErrorStatus(error: unknown): GetStationsErrorStatus | null {
  return getErrorStatus(error, [401, 403]) as GetStationsErrorStatus | null;
}

async function getTaxClasses(): Promise<GetTaxClassesResponse> {
  const { data } = await api.get(CATALOG_TAX_CLASSES_PATH);

  return taxClassesResponseSchema.parse(data);
}

async function getStations(): Promise<GetStationsResponse> {
  const { data } = await api.get(CATALOG_STATIONS_PATH);

  return stationsResponseSchema.parse(data);
}

export type {
  GetStationsErrorStatus,
  GetStationsResponse,
  GetTaxClassesErrorStatus,
  GetTaxClassesResponse,
};
export {
  CATALOG_STATIONS_PATH,
  CATALOG_TAX_CLASSES_PATH,
  getStations,
  getStationsErrorStatus,
  getTaxClasses,
  getTaxClassesErrorStatus,
};
