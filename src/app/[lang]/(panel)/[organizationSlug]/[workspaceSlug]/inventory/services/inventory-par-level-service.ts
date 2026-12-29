import { isAxiosError } from "axios";
import { z } from "zod";

import {
  parLevelMutationRowSchema,
  parLevelRowSchema,
  replaceParLevelsBodySchema,
} from "../schemas/inventory-par-level-schema";
import type { ReplaceParLevelsBody } from "../schemas/inventory-par-level-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Par levels — the reorder config behind the below-par stock report. The
 * PUT carries the whole state: rows in the list are upserted, par rows for
 * ingredients absent from it are deleted. Par management is guarded by
 * `inventory:ingredient:update` (ingredient-domain config); the writes
 * emit no domain events, only audit rows, so nothing subscribes here.
 */
const INVENTORY_PAR_LEVELS_PATH = "/v1/workspace/inventory/par-levels";

const parLevelsResponseSchema = z.object({
  levels: z.array(parLevelRowSchema),
});

const replaceParLevelsResponseSchema = z.object({
  levels: z.array(parLevelMutationRowSchema),
});

type GetParLevelsResponse = ApiJsonResponse<"getParLevels">;
type ReplaceParLevelsResponse = ApiJsonResponse<"replaceParLevels">;

type GetParLevelsErrorStatus = 401 | 403;

function getParLevelsErrorStatus(
  error: unknown
): GetParLevelsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

type ReplaceParLevelsErrorStatus = 400 | 401 | 403 | 404;

function getReplaceParLevelsErrorStatus(
  error: unknown
): ReplaceParLevelsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return status;
  }

  return null;
}

async function getParLevels(): Promise<GetParLevelsResponse> {
  const { data } = await api.get(INVENTORY_PAR_LEVELS_PATH);

  return parLevelsResponseSchema.parse(data);
}

/**
 * Replaces the workspace's par configuration. 404 means an ingredient in
 * the list is unknown in this workspace (deleted between load and save).
 */
async function replaceParLevels(
  input: ReplaceParLevelsBody
): Promise<ReplaceParLevelsResponse> {
  const body = replaceParLevelsBodySchema.parse(input);

  const { data } = await api.put(INVENTORY_PAR_LEVELS_PATH, body);

  return replaceParLevelsResponseSchema.parse(data);
}

export type {
  GetParLevelsErrorStatus,
  GetParLevelsResponse,
  ReplaceParLevelsErrorStatus,
  ReplaceParLevelsResponse,
};
export {
  INVENTORY_PAR_LEVELS_PATH,
  getParLevels,
  getParLevelsErrorStatus,
  getReplaceParLevelsErrorStatus,
  parLevelsResponseSchema,
  replaceParLevels,
  replaceParLevelsResponseSchema,
};
