import { isAxiosError } from "axios";
import { z } from "zod";

import {
  createSectionBodySchema,
  floorSectionSchema,
  reorderSectionsBodySchema,
  updateSectionBodySchema,
} from "../schemas/floor-section-schema";
import {
  createTableBodySchema,
  floorTableSchema,
  updateTableBodySchema,
} from "../schemas/floor-table-schema";
import type {
  CreateSectionBody,
  ReorderSectionsBody,
  UpdateSectionBody,
} from "../schemas/floor-section-schema";
import type {
  CreateTableBody,
  UpdateTableBody,
} from "../schemas/floor-table-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped floor sections and tables. Every call carries the tenant
 * headers injected by the axios interceptor (x-organization-id /
 * x-workspace-id from the active workspace) — no explicit ids are sent or
 * needed.
 */
const FLOOR_SECTIONS_PATH = "/v1/workspace/floor/sections";
const FLOOR_TABLES_PATH = "/v1/workspace/floor/tables";

const sectionsResponseSchema = z.object({
  sections: z.array(floorSectionSchema),
});

const sectionResponseSchema = z.object({
  section: floorSectionSchema.nullable(),
});

const tablesResponseSchema = z.object({
  tables: z.array(floorTableSchema),
});

const tableResponseSchema = z.object({
  table: floorTableSchema.nullable(),
});

type GetSectionsResponse = ApiJsonResponse<"getSections">;
type CreateSectionResponse = ApiJsonResponse<"createSection", 201>;
type UpdateSectionResponse = ApiJsonResponse<"updateSection">;
type DeleteSectionResponse = ApiJsonResponse<"deleteSection">;
type RestoreSectionResponse = ApiJsonResponse<"restoreSection">;
type GetTablesResponse = ApiJsonResponse<"getTables">;
type CreateTableResponse = ApiJsonResponse<"createTable", 201>;
type UpdateTableResponse = ApiJsonResponse<"updateTable">;
type DeleteTableResponse = ApiJsonResponse<"deleteTable">;
type RestoreTableResponse = ApiJsonResponse<"restoreTable">;

type GetSectionsErrorStatus = 401 | 403;

function getSectionsErrorStatus(
  error: unknown
): GetSectionsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

type CreateSectionErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreateSectionErrorStatus(
  error: unknown
): CreateSectionErrorStatus | null {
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

type UpdateSectionErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateSectionErrorStatus(
  error: unknown
): UpdateSectionErrorStatus | null {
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

type DeleteSectionErrorStatus = 401 | 403 | 404;

function getDeleteSectionErrorStatus(
  error: unknown
): DeleteSectionErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403 || status === 404) return status;

  return null;
}

type RestoreSectionErrorStatus = 401 | 403 | 404;

function getRestoreSectionErrorStatus(
  error: unknown
): RestoreSectionErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403 || status === 404) return status;

  return null;
}

type GetTablesErrorStatus = 401 | 403;

function getTablesErrorStatus(error: unknown): GetTablesErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

type CreateTableErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreateTableErrorStatus(
  error: unknown
): CreateTableErrorStatus | null {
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

type UpdateTableErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateTableErrorStatus(
  error: unknown
): UpdateTableErrorStatus | null {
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

type DeleteTableErrorStatus = 401 | 403 | 404 | 409;

function getDeleteTableErrorStatus(
  error: unknown
): DeleteTableErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 409
  ) {
    return status;
  }

  return null;
}

type RestoreTableErrorStatus = 401 | 403 | 404 | 409;

function getRestoreTableErrorStatus(
  error: unknown
): RestoreTableErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 409
  ) {
    return status;
  }

  return null;
}

async function getSections(): Promise<GetSectionsResponse> {
  const { data } = await api.get(FLOOR_SECTIONS_PATH);

  return sectionsResponseSchema.parse(data);
}

async function createSection(
  input: CreateSectionBody
): Promise<CreateSectionResponse> {
  const body = createSectionBodySchema.parse(input);

  const { data } = await api.post(FLOOR_SECTIONS_PATH, body);

  return sectionResponseSchema.parse(data);
}

async function updateSection(
  sectionId: string,
  input: UpdateSectionBody
): Promise<UpdateSectionResponse> {
  const body = updateSectionBodySchema.parse(input);

  const { data } = await api.patch(`${FLOOR_SECTIONS_PATH}/${sectionId}`, body);

  return sectionResponseSchema.parse(data);
}

/**
 * Deleting a section archives it (`isActive: false`); its tables keep their
 * assignment and reappear with it on the floor grid once the section is
 * restored again through `restoreSection`.
 */
async function deleteSection(
  sectionId: string
): Promise<DeleteSectionResponse> {
  const { data } = await api.delete(`${FLOOR_SECTIONS_PATH}/${sectionId}`);

  return sectionResponseSchema.parse(data);
}

/**
 * Restores an archived section (`isActive: true`) — the un-archive edge of
 * `deleteSection`. Already-active sections return the current row unchanged.
 */
async function restoreSection(
  sectionId: string
): Promise<RestoreSectionResponse> {
  const { data } = await api.post(
    `${FLOOR_SECTIONS_PATH}/${sectionId}/restore`
  );

  return sectionResponseSchema.parse(data);
}

type ReorderSectionsErrorStatus = 400 | 401 | 403 | 409;

function getReorderSectionsErrorStatus(
  error: unknown
): ReorderSectionsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 403 || status === 409) {
    return status;
  }

  return null;
}

/**
 * Rewrites section positions from a full ordered id list — the engine
 * validates it against the workspace's *current* sections (every id exactly
 * once, archived ones included) and repositions 0..n-1 over that order; a
 * stale view is rejected with 409.
 */
async function reorderSections(
  input: ReorderSectionsBody
): Promise<GetSectionsResponse> {
  const body = reorderSectionsBodySchema.parse(input);

  const { data } = await api.patch(`${FLOOR_SECTIONS_PATH}/reorder`, body);

  return sectionsResponseSchema.parse(data);
}

async function getTables(): Promise<GetTablesResponse> {
  const { data } = await api.get(FLOOR_TABLES_PATH);

  return tablesResponseSchema.parse(data);
}

async function createTable(
  input: CreateTableBody
): Promise<CreateTableResponse> {
  const body = createTableBodySchema.parse(input);

  const { data } = await api.post(FLOOR_TABLES_PATH, body);

  return tableResponseSchema.parse(data);
}

async function updateTable(
  tableId: string,
  input: UpdateTableBody
): Promise<UpdateTableResponse> {
  const body = updateTableBodySchema.parse(input);

  const { data } = await api.patch(`${FLOOR_TABLES_PATH}/${tableId}`, body);

  return tableResponseSchema.parse(data);
}

/**
 * Deleting a table archives it (`isActive: false`). The engine only allows
 * it for free, unmerged tables (409 otherwise); it reappears on the dining
 * view through `restoreTable` in the state it carried when archived.
 */
async function deleteTable(tableId: string): Promise<DeleteTableResponse> {
  const { data } = await api.delete(`${FLOOR_TABLES_PATH}/${tableId}`);

  return tableResponseSchema.parse(data);
}

/**
 * Restores an archived table (`isActive: true`) — the un-archive edge of
 * `deleteTable`. Already-active tables return the current row unchanged; a
 * table archived while merged into another stays blocked (409) until the
 * split of its parent restores it.
 */
async function restoreTable(tableId: string): Promise<RestoreTableResponse> {
  const { data } = await api.post(`${FLOOR_TABLES_PATH}/${tableId}/restore`);

  return tableResponseSchema.parse(data);
}

export type {
  CreateSectionErrorStatus,
  CreateSectionResponse,
  CreateTableErrorStatus,
  CreateTableResponse,
  DeleteSectionErrorStatus,
  DeleteSectionResponse,
  DeleteTableErrorStatus,
  DeleteTableResponse,
  GetSectionsErrorStatus,
  GetSectionsResponse,
  GetTablesErrorStatus,
  GetTablesResponse,
  ReorderSectionsErrorStatus,
  ReorderSectionsBody,
  RestoreSectionErrorStatus,
  RestoreSectionResponse,
  RestoreTableErrorStatus,
  RestoreTableResponse,
  UpdateSectionErrorStatus,
  UpdateSectionResponse,
  UpdateTableErrorStatus,
  UpdateTableResponse,
};
export {
  FLOOR_SECTIONS_PATH,
  FLOOR_TABLES_PATH,
  createSection,
  createTable,
  deleteSection,
  deleteTable,
  getCreateSectionErrorStatus,
  getCreateTableErrorStatus,
  getDeleteSectionErrorStatus,
  getDeleteTableErrorStatus,
  getRestoreSectionErrorStatus,
  getRestoreTableErrorStatus,
  getSections,
  getSectionsErrorStatus,
  getTables,
  getTablesErrorStatus,
  getUpdateSectionErrorStatus,
  getUpdateTableErrorStatus,
  getReorderSectionsErrorStatus,
  reorderSections,
  restoreSection,
  restoreTable,
  sectionResponseSchema,
  sectionsResponseSchema,
  tableResponseSchema,
  tablesResponseSchema,
  updateSection,
  updateTable,
};
