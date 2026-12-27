import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's kitchen station entity. The shape is the generated
 * OpenAPI response of the station operations; the zod schema stays as the
 * runtime validation layer for the services in this feature. Unlike
 * categories, stations carry no `isActive` — delete is a hard delete (menu
 * items routed to the station lose their routing through the set-null FK).
 */
const catalogStationSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  position: z.number().int().min(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createStationBodySchema = z.object({
  name: z.string().min(1).max(100),
});

/**
 * The engine's update body carries both fields: the name, and the position —
 * the routing config whose order the station first by position is the
 * default station items without a station route to. Drag ordering no longer
 * commits through this route (the batch `reorderStations` endpoint covers
 * it); a name-only edit never touches the position.
 */
const updateStationBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  position: z.number().int().min(0).optional(),
});

/**
 * The engine validates the reorder body against the workspace's *current*
 * stations: every id exactly once. Callers must always send the full ordered
 * id list, never a filtered subset. Position is also routing config — the
 * station first by position is the default station items without a station
 * route to.
 */
const reorderStationsBodySchema = z.object({
  stationIds: z.array(z.uuid()),
});

/**
 * The station form. The name is the only input (1–100 chars, engine rejects
 * duplicates with 409); position is managed by the list's drag ordering.
 */
const stationFormSchema = z.object({
  name: z.string(),
});

type StationFormMessages = {
  nameRequired: string;
  nameTooLong: string;
};

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults.
 */
function createStationFormSchema(messages: StationFormMessages) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
  });
}

type CatalogStation = ApiJsonResponse<"getStations">["stations"][number];
type CreateStationBody = ApiRequestBody<"createStation">;
type UpdateStationBody = ApiRequestBody<"updateStation">;
type ReorderStationsBody = ApiRequestBody<"reorderStations">;
type StationFormValues = z.infer<typeof stationFormSchema>;

export {
  catalogStationSchema,
  createStationBodySchema,
  createStationFormSchema,
  reorderStationsBodySchema,
  stationFormSchema,
  updateStationBodySchema,
};
export type {
  CatalogStation,
  CreateStationBody,
  ReorderStationsBody,
  StationFormMessages,
  StationFormValues,
  UpdateStationBody,
};
