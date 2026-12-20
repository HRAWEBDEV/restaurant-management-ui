import { z } from "zod";

import type { ApiJsonResponse } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's tax class and kitchen station entities. Only the
 * reads live here today (the item form consumes both lists); the
 * `menu/settings` page adds the CRUD bodies on top of this module.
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

const stationSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  position: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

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
