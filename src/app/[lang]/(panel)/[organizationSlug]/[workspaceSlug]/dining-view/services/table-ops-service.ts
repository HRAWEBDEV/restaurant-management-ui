import { isAxiosError } from "axios";

import {
  mergeTablesBodySchema,
  seatTableBodySchema,
  transitionTableStateBodySchema,
} from "../schemas/table-ops-schema";
import type {
  MergeTablesBody,
  SeatTableBody,
  TransitionTableStateBody,
} from "../schemas/table-ops-schema";
import {
  FLOOR_TABLES_PATH,
  tableResponseSchema,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/services/floor-service";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Operational (seating / states / merging) floor-table endpoints of the
 * dining view. Every call carries the tenant headers injected by the axios
 * interceptor (x-organization-id / x-workspace-id from the active
 * workspace) — no explicit ids are sent or needed.
 *
 * All four operations answer with the same `{ table }` envelope as
 * `updateTable`, so the response schema is shared with the floor service.
 */
const seatTableResponseSchema = tableResponseSchema;
const transitionTableStateResponseSchema = tableResponseSchema;
const mergeTablesResponseSchema = tableResponseSchema;
const splitTableResponseSchema = tableResponseSchema;

type SeatTableResponse = ApiJsonResponse<"seatTable">;
type TransitionTableStateResponse = ApiJsonResponse<"transitionTableState">;
type MergeTablesResponse = ApiJsonResponse<"mergeTables">;
type SplitTableResponse = ApiJsonResponse<"splitTable">;

type TableOpErrorStatus = 400 | 401 | 403 | 404 | 409;

/**
 * The ops endpoints fail with a validation (400), auth (401), permission
 * (403), missing-table (404) or state-conflict (409) error — the conflict
 * status is the expected one in a live dining room, where another shift
 * member may have already changed a table's state.
 */
function getTableOpErrorStatus(error: unknown): TableOpErrorStatus | null {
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

async function seatTable(
  tableId: string,
  input: SeatTableBody
): Promise<SeatTableResponse> {
  const body = seatTableBodySchema.parse(input);

  const { data } = await api.post(`${FLOOR_TABLES_PATH}/${tableId}/seat`, body);

  return seatTableResponseSchema.parse(data);
}

async function transitionTableState(
  tableId: string,
  input: TransitionTableStateBody
): Promise<TransitionTableStateResponse> {
  const body = transitionTableStateBodySchema.parse(input);

  const { data } = await api.post(
    `${FLOOR_TABLES_PATH}/${tableId}/state`,
    body
  );

  return transitionTableStateResponseSchema.parse(data);
}

async function mergeTables(
  parentId: string,
  input: MergeTablesBody
): Promise<MergeTablesResponse> {
  const body = mergeTablesBodySchema.parse(input);

  const { data } = await api.post(
    `${FLOOR_TABLES_PATH}/${parentId}/merge`,
    body
  );

  return mergeTablesResponseSchema.parse(data);
}

/**
 * Splitting takes no body: the engine clears `mergedIntoId` on every child
 * pointing at the parent, restoring them to the grid.
 */
async function splitTable(parentId: string): Promise<SplitTableResponse> {
  const { data } = await api.post(`${FLOOR_TABLES_PATH}/${parentId}/split`);

  return splitTableResponseSchema.parse(data);
}

export type {
  SeatTableResponse,
  SplitTableResponse,
  TableOpErrorStatus,
  TransitionTableStateResponse,
};
export {
  getTableOpErrorStatus,
  mergeTables,
  seatTable,
  splitTable,
  transitionTableState,
};
