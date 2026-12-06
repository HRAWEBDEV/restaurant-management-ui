import { isAxiosError } from "axios";
import { z } from "zod";

import {
  organizationMemberSchema,
  organizationSchema,
} from "@/app/[lang]/(panel)/organizations/services/organization-service";
import { userSchema } from "@/app/[lang]/(panel)/user/services/user-service";
import { api } from "@/utils/axios";

const WORKSPACE_MEMBER_ROLES = ["admin", "member"] as const;

const workspaceSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const workspaceMemberSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  organizationMemberId: z.uuid(),
  organizationId: z.uuid(),
  role: z.enum(WORKSPACE_MEMBER_ROLES),
  joinedAt: z.string(),
  addedBy: z.string().nullable(),
});

type PanelWorkspace = z.infer<typeof workspaceSchema>;
type PanelWorkspaceMember = z.infer<typeof workspaceMemberSchema>;

const createWorkspaceBodySchema = z.object({
  organizationId: z.uuid(),
  name: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
});

type CreateWorkspaceBody = z.infer<typeof createWorkspaceBodySchema>;

const updateWorkspaceBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().nullable().optional(),
});

type UpdateWorkspaceBody = z.infer<typeof updateWorkspaceBodySchema>;

const updateWorkspaceMemberRoleBodySchema = z.object({
  role: z.enum(WORKSPACE_MEMBER_ROLES),
});

type UpdateWorkspaceMemberRoleBody = z.infer<
  typeof updateWorkspaceMemberRoleBodySchema
>;

const addWorkspaceMemberBodySchema = z.object({
  userId: z.string().min(1),
  role: z.enum(WORKSPACE_MEMBER_ROLES).optional(),
});

type AddWorkspaceMemberBody = z.infer<typeof addWorkspaceMemberBodySchema>;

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

type GetWorkspacesResponse = z.infer<typeof workspacesResponseSchema>;

const workspaceWithMembershipResponseSchema = z.object({
  workspace: workspaceSchema.nullable(),
  organization: organizationSchema.nullable(),
  membership: organizationMemberSchema.nullable(),
  workspaceMembership: workspaceMemberSchema.nullable(),
});

type GetWorkspaceWithMembershipResponse = z.infer<
  typeof workspaceWithMembershipResponseSchema
>;

const workspaceMembersResponseSchema = z.object({
  members: z.array(
    z.object({
      member: workspaceMemberSchema,
      workspace: workspaceSchema,
      organization: organizationSchema,
      user: userSchema,
      addedByUser: userSchema.nullable(),
    }),
  ),
});

type WorkspaceMemberWithRelations = z.infer<
  typeof workspaceMembersResponseSchema
>["members"][number];
type GetWorkspaceMembersResponse = z.infer<
  typeof workspaceMembersResponseSchema
>;

const workspaceResponseSchema = z.object({
  workspace: workspaceSchema.nullable(),
});

type WorkspaceResponse = z.infer<typeof workspaceResponseSchema>;

const workspaceMemberResponseSchema = z.object({
  member: workspaceMemberSchema,
});

type WorkspaceMemberResponse = z.infer<typeof workspaceMemberResponseSchema>;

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
  createWorkspace,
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
