import { isAxiosError } from "axios";
import { z } from "zod";

import { userSchema } from "@/app/[lang]/(panel)/user/services/user-service";
import type {
  ApiJsonResponse,
  ApiRequestBody,
} from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

const ORGANIZATION_MEMBER_ROLES = ["owner", "admin", "member"] as const;

const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  logo: z.string().nullable(),
  description: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const organizationMemberSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  userId: z.string(),
  role: z.enum(ORGANIZATION_MEMBER_ROLES),
  joinedAt: z.string(),
  addedBy: z.string().nullable(),
});

const updateOrganizationBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  logo: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

type PanelOrganization = ApiJsonResponse<"getOrganizations">["organizations"][number];
type PanelOrganizationMember = ApiJsonResponse<"updateOrganizationMemberRole">["member"];
type UpdateOrganizationBody = ApiRequestBody<"updateOrganization">;

const ORGANIZATIONS_PATH = "/v1/organizations";

const ORGANIZATION_LOGO_FILE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;
const ORGANIZATION_LOGO_MAX_SIZE = 2 * 1024 * 1024;

const updateOrganizationLogoBodySchema = z.object({
  logo: z
    .file()
    .mime([...ORGANIZATION_LOGO_FILE_TYPES])
    .max(ORGANIZATION_LOGO_MAX_SIZE),
});

type UpdateOrganizationLogoBody = z.infer<
  typeof updateOrganizationLogoBodySchema
>;

const updateOrganizationMemberRoleBodySchema = z.object({
  role: z.enum(ORGANIZATION_MEMBER_ROLES),
});

type UpdateOrganizationMemberRoleBody = ApiRequestBody<"updateOrganizationMemberRole">;

const ORGANIZATION_ACCOUNT_PATH = "/v1/organizations/account";

const createOrganizationAccountBodySchema = z.object({
  organization: z.object({
    name: z.string().min(1).max(100),
    logo: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
  }),
  workspace: z
    .object({
      name: z.string().min(1).max(100).optional(),
      description: z.string().nullable().optional(),
    })
    .optional(),
});

type CreateOrganizationAccountBody = ApiRequestBody<"createAccount">;

const ORGANIZATION_USERS_PATH = "/v1/organization/users";

const createOrganizationUserBodySchema = z.object({
  name: z.string().min(1).max(100),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_.]+$/)
    .optional(),
  email: z.email(),
  password: z.string().min(8).max(128),
  workspaceId: z.uuid().optional(),
});

type CreateOrganizationUserBody = ApiRequestBody<"createOrganizationUser">;

// Local mirror of the full workspace entity so this module does not import
// from the workspaces feature (which already imports schemas from here).
// Matches the engine's `workspaceWithMinorUnitsSchema`; locked to the same
// generated OpenAPI shape by src/api-spec/contract-checks.ts.
const ORGANIZATION_USER_WORKSPACE_ROLES = ["admin", "member"] as const;

const organizationUserWorkspaceMemberSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  organizationMemberId: z.uuid(),
  organizationId: z.uuid(),
  role: z.enum(ORGANIZATION_USER_WORKSPACE_ROLES),
  joinedAt: z.string(),
  addedBy: z.string().nullable(),
});

const accountWorkspaceSchema = z.object({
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

const organizationsResponseSchema = z.object({
  organizations: z.array(organizationSchema),
});

const organizationWithMembershipResponseSchema = z.object({
  organization: organizationSchema.nullable(),
  membership: organizationMemberSchema.nullable(),
});

const organizationMembersFullResponseSchema = z.object({
  members: z.array(
    z.object({
      member: organizationMemberSchema,
      organization: organizationSchema,
      user: userSchema,
      addedByUser: userSchema.nullable(),
    }),
  ),
});

const organizationMembersLimitedResponseSchema = z.object({
  members: z.array(
    z.object({
      user: z.object({
        firstName: z.string(),
        lastName: z.string(),
        email: z.string(),
      }),
    }),
  ),
});

const organizationMembersResponseSchema = z.union([
  organizationMembersFullResponseSchema,
  organizationMembersLimitedResponseSchema,
]);

const updateOrganizationResponseSchema = z.object({
  organization: organizationSchema.nullable(),
});

const organizationMemberResponseSchema = z.object({
  member: organizationMemberSchema,
});

const createOrganizationAccountResponseSchema = z.object({
  organization: organizationSchema,
  workspace: accountWorkspaceSchema,
});

const createOrganizationUserResponseSchema = z.object({
  user: userSchema,
  member: organizationMemberSchema,
  workspaceMember: organizationUserWorkspaceMemberSchema.nullable(),
});

type GetOrganizationsResponse = ApiJsonResponse<"getOrganizations">;
type GetOrganizationWithMembershipResponse = ApiJsonResponse<"getOrganizationById">;
type GetOrganizationMembersResponse = ApiJsonResponse<"getOrganizationMembers">;
type OrganizationMemberWithRelations = Extract<
  GetOrganizationMembersResponse,
  { members: { member: unknown }[] }
>["members"][number];
type LimitedOrganizationMember = Extract<
  GetOrganizationMembersResponse,
  { members: { user: unknown }[] }
>["members"][number];
type UpdateOrganizationResponse = ApiJsonResponse<"updateOrganization">;
type OrganizationMemberResponse = ApiJsonResponse<"updateOrganizationMemberRole">;
type CreateOrganizationAccountResponse = ApiJsonResponse<"createAccount", 201>;
type CreateOrganizationUserResponse = ApiJsonResponse<"createOrganizationUser", 201>;

type GetOrganizationsErrorStatus = 401;

function getOrganizationsErrorStatus(
  error: unknown
): GetOrganizationsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401) return status;

  return null;
}

async function getOrganizations(): Promise<GetOrganizationsResponse> {
  const { data } = await api.get(ORGANIZATIONS_PATH);

  return organizationsResponseSchema.parse(data);
}

type GetOrganizationErrorStatus = 404 | 401;

function getOrganizationErrorStatus(
  error: unknown
): GetOrganizationErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 404 || status === 401) return status;

  return null;
}

async function getOrganization(
  id: string
): Promise<GetOrganizationWithMembershipResponse> {
  const { data } = await api.get(`${ORGANIZATIONS_PATH}/${id}`);

  return organizationWithMembershipResponseSchema.parse(data);
}

type GetOrganizationMembersErrorStatus = 404 | 401;

function getOrganizationMembersErrorStatus(
  error: unknown
): GetOrganizationMembersErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 404 || status === 401) return status;

  return null;
}

async function getOrganizationMembers(
  id: string
): Promise<GetOrganizationMembersResponse> {
  const { data } = await api.get(`${ORGANIZATIONS_PATH}/${id}/members`);

  return organizationMembersResponseSchema.parse(data);
}

type UpdateOrganizationErrorStatus = 400 | 403 | 404 | 401;

function getUpdateOrganizationErrorStatus(
  error: unknown
): UpdateOrganizationErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 403 || status === 404 || status === 401) {
    return status;
  }

  return null;
}

async function updateOrganization(
  id: string,
  input: UpdateOrganizationBody
): Promise<UpdateOrganizationResponse> {
  const body = updateOrganizationBodySchema.parse(input);

  const { data } = await api.patch(`${ORGANIZATIONS_PATH}/${id}`, body);

  return updateOrganizationResponseSchema.parse(data);
}

type UpdateOrganizationLogoErrorStatus = 400 | 403 | 404 | 401;

function getUpdateOrganizationLogoErrorStatus(
  error: unknown
): UpdateOrganizationLogoErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 403 || status === 404 || status === 401) {
    return status;
  }

  return null;
}

async function updateOrganizationLogo(
  id: string,
  input: UpdateOrganizationLogoBody
): Promise<UpdateOrganizationResponse> {
  const { logo } = updateOrganizationLogoBodySchema.parse(input);

  const formData = new FormData();
  formData.append("logo", logo);

  const { data } = await api.put(`${ORGANIZATIONS_PATH}/${id}/logo`, formData);

  return updateOrganizationResponseSchema.parse(data);
}

type UpdateOrganizationMemberRoleErrorStatus = 400 | 403 | 404 | 401;

function getUpdateOrganizationMemberRoleErrorStatus(
  error: unknown
): UpdateOrganizationMemberRoleErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 403 || status === 404 || status === 401) {
    return status;
  }

  return null;
}

async function updateOrganizationMemberRole(
  id: string,
  memberId: string,
  input: UpdateOrganizationMemberRoleBody
): Promise<OrganizationMemberResponse> {
  const body = updateOrganizationMemberRoleBodySchema.parse(input);

  const { data } = await api.patch(
    `${ORGANIZATIONS_PATH}/${id}/members/${memberId}`,
    body
  );

  return organizationMemberResponseSchema.parse(data);
}

type RemoveOrganizationMemberErrorStatus = 403 | 404 | 401;

function getRemoveOrganizationMemberErrorStatus(
  error: unknown
): RemoveOrganizationMemberErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 403 || status === 404 || status === 401) return status;

  return null;
}

async function removeOrganizationMember(
  id: string,
  memberId: string
): Promise<OrganizationMemberResponse> {
  const { data } = await api.delete(
    `${ORGANIZATIONS_PATH}/${id}/members/${memberId}`
  );

  return organizationMemberResponseSchema.parse(data);
}

type CreateOrganizationAccountErrorStatus = 400;

function getCreateOrganizationAccountErrorStatus(
  error: unknown
): CreateOrganizationAccountErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400) return status;

  return null;
}

async function createOrganizationAccount(
  input: CreateOrganizationAccountBody
): Promise<CreateOrganizationAccountResponse> {
  const body = createOrganizationAccountBodySchema.parse(input);

  const { data } = await api.post(ORGANIZATION_ACCOUNT_PATH, body);

  return createOrganizationAccountResponseSchema.parse(data);
}

type CreateOrganizationUserErrorStatus = 400 | 401 | 403 | 404 | 409;

function getCreateOrganizationUserErrorStatus(
  error: unknown
): CreateOrganizationUserErrorStatus | null {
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

async function createOrganizationUser(
  input: CreateOrganizationUserBody
): Promise<CreateOrganizationUserResponse> {
  const body = createOrganizationUserBodySchema.parse(input);

  const { data } = await api.post(ORGANIZATION_USERS_PATH, body);

  return createOrganizationUserResponseSchema.parse(data);
}

export {
  ORGANIZATION_ACCOUNT_PATH,
  ORGANIZATION_USERS_PATH,
  ORGANIZATION_LOGO_FILE_TYPES,
  ORGANIZATION_LOGO_MAX_SIZE,
  ORGANIZATION_MEMBER_ROLES,
  ORGANIZATIONS_PATH,
  createOrganizationAccount,
  createOrganizationAccountBodySchema,
  createOrganizationAccountResponseSchema,
  createOrganizationUser,
  createOrganizationUserBodySchema,
  createOrganizationUserResponseSchema,
  getCreateOrganizationAccountErrorStatus,
  getCreateOrganizationUserErrorStatus,
  getOrganization,
  getOrganizationErrorStatus,
  getOrganizationMembers,
  getOrganizationMembersErrorStatus,
  getOrganizations,
  getOrganizationsErrorStatus,
  getRemoveOrganizationMemberErrorStatus,
  getUpdateOrganizationErrorStatus,
  getUpdateOrganizationLogoErrorStatus,
  getUpdateOrganizationMemberRoleErrorStatus,
  organizationMemberResponseSchema,
  organizationMemberSchema,
  organizationMembersResponseSchema,
  organizationSchema,
  organizationWithMembershipResponseSchema,
  organizationsResponseSchema,
  removeOrganizationMember,
  updateOrganization,
  updateOrganizationBodySchema,
  updateOrganizationLogo,
  updateOrganizationMemberRole,
  updateOrganizationMemberRoleBodySchema,
  updateOrganizationResponseSchema,
};
export type {
  CreateOrganizationAccountBody,
  CreateOrganizationAccountErrorStatus,
  CreateOrganizationAccountResponse,
  CreateOrganizationUserBody,
  CreateOrganizationUserErrorStatus,
  CreateOrganizationUserResponse,
  GetOrganizationErrorStatus,
  GetOrganizationMembersErrorStatus,
  GetOrganizationMembersResponse,
  GetOrganizationWithMembershipResponse,
  GetOrganizationsErrorStatus,
  GetOrganizationsResponse,
  LimitedOrganizationMember,
  OrganizationMemberResponse,
  OrganizationMemberWithRelations,
  PanelOrganization,
  PanelOrganizationMember,
  RemoveOrganizationMemberErrorStatus,
  UpdateOrganizationBody,
  UpdateOrganizationErrorStatus,
  UpdateOrganizationLogoBody,
  UpdateOrganizationLogoErrorStatus,
  UpdateOrganizationMemberRoleBody,
  UpdateOrganizationMemberRoleErrorStatus,
  UpdateOrganizationResponse,
};
