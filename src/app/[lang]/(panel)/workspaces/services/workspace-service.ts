import { isAxiosError } from "axios";
import { z } from "zod";

import {
  organizationMemberSchema,
  organizationSchema,
} from "@/app/[lang]/(panel)/organizations/services/organization-service";
import { userSchema } from "@/app/[lang]/(panel)/user/services/user-service";
import type {
  ApiJsonResponse,
  ApiRequestBody,
} from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

const WORKSPACE_MEMBER_ROLES = ["admin", "member"] as const;

/**
 * The engine validates `workspace.currency` as an ISO 4217 code; the field
 * is optional in both bodies, and an omitted currency leaves the stored one
 * (or the `USD` column default) untouched.
 */
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/**
 * Mirrors the engine's workspace entity (`selectWorkspaceSchema` extended
 * with the currency's minor-unit exponent, so clients can scale amounts
 * without their own currency table). Locked to the generated OpenAPI shape
 * by src/api-spec/contract-checks.ts.
 */
const workspaceSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  currency: z.string(),
  timezone: z.string(),
  businessDayBoundary: z.string(),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  minorUnits: z.number().int().min(0).max(4),
});

/**
 * The members join embeds the base workspace without `minorUnits` — the
 * engine only attaches the exponent to the direct workspace responses.
 */
const workspaceMembersViewSchema = workspaceSchema.omit({ minorUnits: true });

const workspaceMemberSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  organizationMemberId: z.uuid(),
  organizationId: z.uuid(),
  role: z.enum(WORKSPACE_MEMBER_ROLES),
  joinedAt: z.string(),
  addedBy: z.string().nullable(),
});

const createWorkspaceBodySchema = z.object({
  organizationId: z.uuid(),
  name: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
  currency: z.string().regex(CURRENCY_PATTERN).optional(),
});

const updateWorkspaceBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().nullable().optional(),
  currency: z.string().regex(CURRENCY_PATTERN).optional(),
});

const updateWorkspaceMemberRoleBodySchema = z.object({
  role: z.enum(WORKSPACE_MEMBER_ROLES),
});

const addWorkspaceMemberBodySchema = z.object({
  userId: z.string().min(1),
  role: z.enum(WORKSPACE_MEMBER_ROLES).optional(),
});

const WORKSPACES_PATH = "/v1/workspaces";

const workspacesResponseSchema = z.object({
  workspaces: z.array(
    z.object({
      workspace: workspaceSchema,
      organization: organizationSchema,
      member: organizationMemberSchema,
    }),
  ),
});

const workspaceWithMembershipResponseSchema = z.object({
  workspace: workspaceSchema.nullable(),
  organization: organizationSchema.nullable(),
  membership: organizationMemberSchema.nullable(),
  workspaceMembership: workspaceMemberSchema.nullable(),
});

const workspaceMembersResponseSchema = z.object({
  members: z.array(
    z.object({
      member: workspaceMemberSchema,
      workspace: workspaceMembersViewSchema,
      organization: organizationSchema,
      user: userSchema,
      addedByUser: userSchema.nullable(),
    }),
  ),
});

const workspaceResponseSchema = z.object({
  workspace: workspaceSchema.nullable(),
});

const workspaceMemberResponseSchema = z.object({
  member: workspaceMemberSchema,
});

type PanelWorkspace = ApiJsonResponse<"getWorkspaces">["workspaces"][number]["workspace"];
type PanelWorkspaceMember = ApiJsonResponse<"updateWorkspaceMemberRole">["member"];
type GetWorkspacesResponse = ApiJsonResponse<"getWorkspaces">;
type CreateWorkspaceBody = ApiRequestBody<"createWorkspace">;
type UpdateWorkspaceBody = ApiRequestBody<"updateWorkspace">;
type UpdateWorkspaceMemberRoleBody = ApiRequestBody<"updateWorkspaceMemberRole">;
type AddWorkspaceMemberBody = ApiRequestBody<"addWorkspaceMember">;
type GetWorkspaceWithMembershipResponse = ApiJsonResponse<"getWorkspaceById">;
type GetWorkspaceMembersResponse = ApiJsonResponse<"getWorkspaceMembers">;
type WorkspaceMemberWithRelations = GetWorkspaceMembersResponse["members"][number];
type WorkspaceResponse = ApiJsonResponse<"createWorkspace", 201>;
type WorkspaceMemberResponse = ApiJsonResponse<"updateWorkspaceMemberRole">;

type GetWorkspacesErrorStatus = 401;

function getWorkspacesErrorStatus(
  error: unknown
): GetWorkspacesErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401) return status;

  return null;
}

async function getWorkspaces(): Promise<GetWorkspacesResponse> {
  const { data } = await api.get(WORKSPACES_PATH);

  return workspacesResponseSchema.parse(data);
}

type CreateWorkspaceErrorStatus = 400 | 403 | 404 | 401;

function getCreateWorkspaceErrorStatus(
  error: unknown
): CreateWorkspaceErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 403 || status === 404 || status === 401) {
    return status;
  }

  return null;
}

async function createWorkspace(
  input: CreateWorkspaceBody
): Promise<WorkspaceResponse> {
  const body = createWorkspaceBodySchema.parse(input);

  const { data } = await api.post(WORKSPACES_PATH, body);

  return workspaceResponseSchema.parse(data);
}

type GetWorkspaceErrorStatus = 404 | 401;

function getWorkspaceErrorStatus(
  error: unknown
): GetWorkspaceErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 404 || status === 401) return status;

  return null;
}

async function getWorkspace(
  id: string
): Promise<GetWorkspaceWithMembershipResponse> {
  const { data } = await api.get(`${WORKSPACES_PATH}/${id}`);

  return workspaceWithMembershipResponseSchema.parse(data);
}

type UpdateWorkspaceErrorStatus = 400 | 403 | 404 | 401;

function getUpdateWorkspaceErrorStatus(
  error: unknown
): UpdateWorkspaceErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 403 || status === 404 || status === 401) {
    return status;
  }

  return null;
}

async function updateWorkspace(
  id: string,
  input: UpdateWorkspaceBody
): Promise<WorkspaceResponse> {
  const body = updateWorkspaceBodySchema.parse(input);

  const { data } = await api.patch(`${WORKSPACES_PATH}/${id}`, body);

  return workspaceResponseSchema.parse(data);
}

type AddWorkspaceMemberErrorStatus = 400 | 403 | 404 | 409 | 401;

function getAddWorkspaceMemberErrorStatus(
  error: unknown
): AddWorkspaceMemberErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 400 ||
    status === 403 ||
    status === 404 ||
    status === 409 ||
    status === 401
  ) {
    return status;
  }

  return null;
}

type GetWorkspaceMembersErrorStatus = 404 | 401;

function getWorkspaceMembersErrorStatus(
  error: unknown
): GetWorkspaceMembersErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 404 || status === 401) return status;

  return null;
}

async function addWorkspaceMember(
  id: string,
  input: AddWorkspaceMemberBody
): Promise<WorkspaceMemberResponse> {
  const body = addWorkspaceMemberBodySchema.parse(input);

  const { data } = await api.post(`${WORKSPACES_PATH}/${id}/members`, body);

  return workspaceMemberResponseSchema.parse(data);
}

async function getWorkspaceMembers(
  id: string
): Promise<GetWorkspaceMembersResponse> {
  const { data } = await api.get(`${WORKSPACES_PATH}/${id}/members`);

  return workspaceMembersResponseSchema.parse(data);
}

type UpdateWorkspaceMemberRoleErrorStatus = 400 | 403 | 404 | 401;

function getUpdateWorkspaceMemberRoleErrorStatus(
  error: unknown
): UpdateWorkspaceMemberRoleErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 403 || status === 404 || status === 401) {
    return status;
  }

  return null;
}

async function updateWorkspaceMemberRole(
  id: string,
  memberId: string,
  input: UpdateWorkspaceMemberRoleBody
): Promise<WorkspaceMemberResponse> {
  const body = updateWorkspaceMemberRoleBodySchema.parse(input);

  const { data } = await api.patch(
    `${WORKSPACES_PATH}/${id}/members/${memberId}`,
    body
  );

  return workspaceMemberResponseSchema.parse(data);
}

type RemoveWorkspaceMemberErrorStatus = 403 | 404 | 401;

function getRemoveWorkspaceMemberErrorStatus(
  error: unknown
): RemoveWorkspaceMemberErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 403 || status === 404 || status === 401) return status;

  return null;
}

async function removeWorkspaceMember(
  id: string,
  memberId: string
): Promise<WorkspaceMemberResponse> {
  const { data } = await api.delete(
    `${WORKSPACES_PATH}/${id}/members/${memberId}`
  );

  return workspaceMemberResponseSchema.parse(data);
}

type LeaveWorkspaceErrorStatus = 403 | 404 | 401;

function getLeaveWorkspaceErrorStatus(
  error: unknown
): LeaveWorkspaceErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 403 || status === 404 || status === 401) return status;

  return null;
}

async function leaveWorkspace(id: string): Promise<WorkspaceMemberResponse> {
  const { data } = await api.delete(`${WORKSPACES_PATH}/${id}/members/me`);

  return workspaceMemberResponseSchema.parse(data);
}

export {
  WORKSPACES_PATH,
  WORKSPACE_MEMBER_ROLES,
  addWorkspaceMember,
  addWorkspaceMemberBodySchema,
  createWorkspace,
  createWorkspaceBodySchema,
  getAddWorkspaceMemberErrorStatus,
  getCreateWorkspaceErrorStatus,
  getLeaveWorkspaceErrorStatus,
  getRemoveWorkspaceMemberErrorStatus,
  getUpdateWorkspaceErrorStatus,
  getUpdateWorkspaceMemberRoleErrorStatus,
  getWorkspace,
  getWorkspaceErrorStatus,
  getWorkspaceMembers,
  getWorkspaceMembersErrorStatus,
  getWorkspaces,
  getWorkspacesErrorStatus,
  leaveWorkspace,
  removeWorkspaceMember,
  updateWorkspace,
  updateWorkspaceMemberRole,
  updateWorkspaceBodySchema,
  updateWorkspaceMemberRoleBodySchema,
  workspaceMemberResponseSchema,
  workspaceMemberSchema,
  workspaceMembersResponseSchema,
  workspaceResponseSchema,
  workspaceSchema,
  workspaceWithMembershipResponseSchema,
  workspacesResponseSchema,
};
export type {
  AddWorkspaceMemberBody,
  AddWorkspaceMemberErrorStatus,
  CreateWorkspaceBody,
  CreateWorkspaceErrorStatus,
  GetWorkspaceErrorStatus,
  GetWorkspaceMembersErrorStatus,
  GetWorkspaceMembersResponse,
  GetWorkspaceWithMembershipResponse,
  GetWorkspacesErrorStatus,
  GetWorkspacesResponse,
  LeaveWorkspaceErrorStatus,
  PanelWorkspace,
  PanelWorkspaceMember,
  RemoveWorkspaceMemberErrorStatus,
  UpdateWorkspaceBody,
  UpdateWorkspaceErrorStatus,
  UpdateWorkspaceMemberRoleBody,
  UpdateWorkspaceMemberRoleErrorStatus,
  WorkspaceMemberResponse,
  WorkspaceMemberWithRelations,
  WorkspaceResponse,
};
