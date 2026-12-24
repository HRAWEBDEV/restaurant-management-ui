import { isAxiosError } from "axios";
import { z } from "zod";

import {
  attachChildGroupBodySchema,
  catalogModifierGroupChildSchema,
  catalogModifierGroupSchema,
  catalogModifierNestingSchema,
  catalogModifierSchema,
  createModifierBodySchema,
  createModifierGroupBodySchema,
  updateModifierBodySchema,
  updateModifierGroupBodySchema,
} from "../schemas/catalog-modifier-schema";
import type {
  AttachChildModifierGroupBody,
  CreateModifierBody,
  CreateModifierGroupBody,
  UpdateModifierBody,
  UpdateModifierGroupBody,
} from "../schemas/catalog-modifier-schema";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * Workspace-scoped catalog modifier groups. Every call carries the tenant
 * headers injected by the axios interceptor (x-organization-id /
 * x-workspace-id from the active workspace) — no explicit ids are sent or
 * needed beyond the resource paths.
 */
const CATALOG_MODIFIER_GROUPS_PATH = "/v1/workspace/catalog/modifier-groups";

function getGroupModifiersPath(groupId: string): string {
  return `${CATALOG_MODIFIER_GROUPS_PATH}/${groupId}/modifiers`;
}

function getGroupChildrenPath(groupId: string): string {
  return `${CATALOG_MODIFIER_GROUPS_PATH}/${groupId}/children`;
}

const modifierGroupsResponseSchema = z.object({
  modifierGroups: z.array(catalogModifierGroupSchema),
});

const modifierGroupResponseSchema = z.object({
  modifierGroup: catalogModifierGroupSchema.nullable(),
});

const modifiersResponseSchema = z.object({
  modifiers: z.array(catalogModifierSchema),
});

const modifierResponseSchema = z.object({
  modifier: catalogModifierSchema.nullable(),
});

const modifierGroupChildrenResponseSchema = z.object({
  children: z.array(catalogModifierGroupChildSchema),
});

const modifierNestingResponseSchema = z.object({
  nesting: catalogModifierNestingSchema.nullable(),
});

type GetModifierGroupsResponse = ApiJsonResponse<"getModifierGroups">;
type CreateModifierGroupResponse = ApiJsonResponse<"createModifierGroup", 201>;
type UpdateModifierGroupResponse = ApiJsonResponse<"updateModifierGroup">;
type ArchiveModifierGroupResponse = ApiJsonResponse<"archiveModifierGroup">;
type GetGroupModifiersResponse = ApiJsonResponse<"getGroupModifiers">;
type CreateModifierResponse = ApiJsonResponse<"createModifier", 201>;
type UpdateModifierResponse = ApiJsonResponse<"updateModifier">;
type ArchiveModifierResponse = ApiJsonResponse<"archiveModifier">;
type GetChildModifierGroupsResponse = ApiJsonResponse<"getChildModifierGroups">;
type AttachChildModifierGroupResponse = ApiJsonResponse<
  "attachChildModifierGroup",
  201
>;
type DetachChildModifierGroupResponse = ApiJsonResponse<
  "detachChildModifierGroup"
>;

type StatusList = readonly [number, ...number[]];

/**
 * Maps an axios failure to the first recognized engine error status, or
 * `null` for anything else (network failures, validation throws).
 */
function getErrorStatus<T extends StatusList>(
  error: unknown,
  statuses: T,
): T[number] | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status !== undefined && statuses.includes(status)) return status;

  return null;
}

type GetModifierGroupsErrorStatus = 401 | 403;

function getModifierGroupsErrorStatus(
  error: unknown,
): GetModifierGroupsErrorStatus | null {
  return getErrorStatus(error, [401, 403] as const);
}

type CreateModifierGroupErrorStatus = 400 | 401 | 403 | 409;

function getCreateModifierGroupErrorStatus(
  error: unknown,
): CreateModifierGroupErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 409] as const);
}

type UpdateModifierGroupErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateModifierGroupErrorStatus(
  error: unknown,
): UpdateModifierGroupErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404, 409] as const);
}

type ArchiveModifierGroupErrorStatus = 400 | 401 | 403 | 404;

function getArchiveModifierGroupErrorStatus(
  error: unknown,
): ArchiveModifierGroupErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404] as const);
}

type GetGroupModifiersErrorStatus = 400 | 401 | 403 | 404;

function getGroupModifiersErrorStatus(
  error: unknown,
): GetGroupModifiersErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404] as const);
}

type CreateModifierErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreateModifierErrorStatus(
  error: unknown,
): CreateModifierErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404, 409] as const);
}

type UpdateModifierErrorStatus = 400 | 401 | 403 | 404 | 409;

function getUpdateModifierErrorStatus(
  error: unknown,
): UpdateModifierErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404, 409] as const);
}

type ArchiveModifierErrorStatus = 400 | 401 | 403 | 404;

function getArchiveModifierErrorStatus(
  error: unknown,
): ArchiveModifierErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404] as const);
}

type GetChildModifierGroupsErrorStatus = 400 | 401 | 403 | 404;

function getChildModifierGroupsErrorStatus(
  error: unknown,
): GetChildModifierGroupsErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404] as const);
}

type AttachChildModifierGroupErrorStatus = 400 | 401 | 403 | 404 | 409;

function getAttachChildModifierGroupErrorStatus(
  error: unknown,
): AttachChildModifierGroupErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404, 409] as const);
}

type DetachChildModifierGroupErrorStatus = 400 | 401 | 403 | 404;

function getDetachChildModifierGroupErrorStatus(
  error: unknown,
): DetachChildModifierGroupErrorStatus | null {
  return getErrorStatus(error, [400, 401, 403, 404] as const);
}

async function getModifierGroups(): Promise<GetModifierGroupsResponse> {
  const { data } = await api.get(CATALOG_MODIFIER_GROUPS_PATH);

  return modifierGroupsResponseSchema.parse(data);
}

async function createModifierGroup(
  input: CreateModifierGroupBody
): Promise<CreateModifierGroupResponse> {
  const body = createModifierGroupBodySchema.parse(input);

  const { data } = await api.post(CATALOG_MODIFIER_GROUPS_PATH, body);

  return modifierGroupResponseSchema.parse(data);
}

async function updateModifierGroup(
  groupId: string,
  input: UpdateModifierGroupBody
): Promise<UpdateModifierGroupResponse> {
  const body = updateModifierGroupBodySchema.parse(input);

  const { data } = await api.patch(
    `${CATALOG_MODIFIER_GROUPS_PATH}/${groupId}`,
    body
  );

  return modifierGroupResponseSchema.parse(data);
}

/**
 * DELETE = archive (`isActive: false`): attachments and nesting edges stay
 * in place; the composite menu read skips archived groups.
 */
async function archiveModifierGroup(
  groupId: string
): Promise<ArchiveModifierGroupResponse> {
  const { data } = await api.delete(
    `${CATALOG_MODIFIER_GROUPS_PATH}/${groupId}`
  );

  return modifierGroupResponseSchema.parse(data);
}

async function getGroupModifiers(
  groupId: string
): Promise<GetGroupModifiersResponse> {
  const { data } = await api.get(getGroupModifiersPath(groupId));

  return modifiersResponseSchema.parse(data);
}

async function createModifier(
  groupId: string,
  input: CreateModifierBody
): Promise<CreateModifierResponse> {
  const body = createModifierBodySchema.parse(input);

  const { data } = await api.post(getGroupModifiersPath(groupId), body);

  return modifierResponseSchema.parse(data);
}

async function updateModifier(
  groupId: string,
  modifierId: string,
  input: UpdateModifierBody
): Promise<UpdateModifierResponse> {
  const body = updateModifierBodySchema.parse(input);

  const { data } = await api.patch(
    `${getGroupModifiersPath(groupId)}/${modifierId}`,
    body
  );

  return modifierResponseSchema.parse(data);
}

async function archiveModifier(
  groupId: string,
  modifierId: string
): Promise<ArchiveModifierResponse> {
  const { data } = await api.delete(
    `${getGroupModifiersPath(groupId)}/${modifierId}`
  );

  return modifierResponseSchema.parse(data);
}

async function getChildModifierGroups(
  groupId: string
): Promise<GetChildModifierGroupsResponse> {
  const { data } = await api.get(getGroupChildrenPath(groupId));

  return modifierGroupChildrenResponseSchema.parse(data);
}

/**
 * Nests a group under another. The engine rejects self-nesting, cycles,
 * chains past three groups, and duplicate pairs with 409.
 */
async function attachChildModifierGroup(
  groupId: string,
  input: AttachChildModifierGroupBody
): Promise<AttachChildModifierGroupResponse> {
  const body = attachChildGroupBodySchema.parse(input);

  const { data } = await api.post(getGroupChildrenPath(groupId), body);

  return modifierNestingResponseSchema.parse(data);
}

async function detachChildModifierGroup(
  groupId: string,
  childGroupId: string
): Promise<DetachChildModifierGroupResponse> {
  const { data } = await api.delete(
    `${getGroupChildrenPath(groupId)}/${childGroupId}`
  );

  return modifierNestingResponseSchema.parse(data);
}

export type {
  ArchiveModifierErrorStatus,
  ArchiveModifierGroupErrorStatus,
  ArchiveModifierGroupResponse,
  ArchiveModifierResponse,
  AttachChildModifierGroupErrorStatus,
  AttachChildModifierGroupResponse,
  CreateModifierErrorStatus,
  CreateModifierGroupErrorStatus,
  CreateModifierGroupResponse,
  CreateModifierResponse,
  DetachChildModifierGroupErrorStatus,
  DetachChildModifierGroupResponse,
  GetChildModifierGroupsErrorStatus,
  GetChildModifierGroupsResponse,
  GetGroupModifiersErrorStatus,
  GetGroupModifiersResponse,
  GetModifierGroupsErrorStatus,
  GetModifierGroupsResponse,
  UpdateModifierErrorStatus,
  UpdateModifierGroupErrorStatus,
  UpdateModifierGroupResponse,
  UpdateModifierResponse,
};
export {
  CATALOG_MODIFIER_GROUPS_PATH,
  archiveModifier,
  archiveModifierGroup,
  attachChildModifierGroup,
  createModifier,
  createModifierGroup,
  detachChildModifierGroup,
  getArchiveModifierErrorStatus,
  getArchiveModifierGroupErrorStatus,
  getAttachChildModifierGroupErrorStatus,
  getChildModifierGroups,
  getChildModifierGroupsErrorStatus,
  getCreateModifierErrorStatus,
  getCreateModifierGroupErrorStatus,
  getDetachChildModifierGroupErrorStatus,
  getGroupChildrenPath,
  getGroupModifiers,
  getGroupModifiersErrorStatus,
  getGroupModifiersPath,
  getModifierGroups,
  getModifierGroupsErrorStatus,
  getUpdateModifierErrorStatus,
  getUpdateModifierGroupErrorStatus,
  modifierGroupChildrenResponseSchema,
  modifierGroupResponseSchema,
  modifierGroupsResponseSchema,
  modifierNestingResponseSchema,
  modifierResponseSchema,
  modifiersResponseSchema,
  updateModifier,
  updateModifierGroup,
};
