import { z } from "zod";

import { catalogStationSchema } from "./catalog-station-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";

/**
 * Read-only catalog settings consumed by the item form: the workspace's tax
 * classes and kitchen stations. CRUD on stations lives in the
 * `catalog-station` feature module — this module only reads what the form
 * needs, sharing the station entity schema with it.
 */
const taxClassSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  /** Basis points, e.g. 825 = 8.25%. */
  rate: z.number().int(),
  isDefault: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const stationSchema = catalogStationSchema;

const taxClassesResponseSchema = z.object({
  taxClasses: z.array(taxClassSchema),
});

const stationsResponseSchema = z.object({
  stations: z.array(stationSchema),
});

type GetTaxClassesResponse = ApiJsonResponse<"getTaxClasses">;
type GetStationsResponse = ApiJsonResponse<"getStations">;

export {
  stationsResponseSchema,
  taxClassesResponseSchema,
  taxClassSchema,
  stationSchema,
};
export type { GetStationsResponse, GetTaxClassesResponse };
