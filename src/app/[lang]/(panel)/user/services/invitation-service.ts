import { isAxiosError } from "axios";
import { z } from "zod";

import {
  organizationMemberSchema,
  organizationSchema,
} from "@/app/[lang]/(panel)/organizations/services/organization-service";
import { userSchema } from "@/app/[lang]/(panel)/user/services/user-service";
import type {
  ApiJsonResponse,
  ApiPathParams,
  ApiRequestBody,
} from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

const ORGANIZATION_INVITATION_STATUSES = [
  "pending",
  "accepted",
  "declined",
  "expired",
  "revoked",
] as const;

const organizationInvitationStatusSchema = z.enum(
  ORGANIZATION_INVITATION_STATUSES
);

const organizationInvitationSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  invitedBy: z.string(),
  invitedUserEmail: z.string(),
  status: organizationInvitationStatusSchema,
  expiresAt: z.string(),
  acceptedAt: z.string().nullable(),
  createdAt: z.string(),
});

const invitationsWithRelationsEntrySchema = z.object({
  invitation: organizationInvitationSchema,
  organization: organizationSchema,
  invitedByUser: userSchema,
});

const organizationInvitationsResponseSchema = z.object({
  invitations: z.array(invitationsWithRelationsEntrySchema),
});

const INVITATIONS_PATH = "/v1/invitations";
const ORGANIZATION_INVITATIONS_PATH = "/v1/organization/invitations";
const ACCEPT_INVITATION_PATH = "/v1/organizations";
const DECLINE_INVITATION_PATH = "/v1/organizations";

const acceptInviteParamsSchema = z.object({
  organizationId: z.uuid(),
  invitationId: z.uuid(),
});

const acceptInviteResponseSchema = z.object({
  invitation: organizationInvitationSchema,
  member: organizationMemberSchema,
});

type PanelOrganizationInvitation = ApiJsonResponse<"getMyInvitations">["invitations"][number]["invitation"];
type OrganizationInvitationWithRelations = ApiJsonResponse<"getMyInvitations">["invitations"][number];
type GetOrganizationInvitationsResponse = ApiJsonResponse<"getMyInvitations">;
type AcceptInviteParams = ApiPathParams<"acceptInvite">;
type DeclineInviteParams = AcceptInviteParams;
type AcceptInviteResponse = ApiJsonResponse<"acceptInvite">;

type AcceptInviteErrorStatus = 400 | 401 | 403 | 404 | 409;

function getAcceptInviteErrorStatus(
  error: unknown
): AcceptInviteErrorStatus | null {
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

async function acceptInvite(
  input: AcceptInviteParams
): Promise<AcceptInviteResponse> {
  const { organizationId, invitationId } = acceptInviteParamsSchema.parse(input);

  const { data } = await api.post(
    `${ACCEPT_INVITATION_PATH}/${organizationId}/invitations/${invitationId}/accept`
  );

  return acceptInviteResponseSchema.parse(data);
}

type DeclineInviteResponse = InvitationResponse;

type DeclineInviteErrorStatus = 400 | 401 | 403 | 404 | 409;

function getDeclineInviteErrorStatus(
  error: unknown
): DeclineInviteErrorStatus | null {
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

async function declineInvite(
  input: DeclineInviteParams
): Promise<DeclineInviteResponse> {
  const { organizationId, invitationId } = acceptInviteParamsSchema.parse(input);

  const { data } = await api.post(
    `${DECLINE_INVITATION_PATH}/${organizationId}/invitations/${invitationId}/decline`
  );

  return invitationResponseSchema.parse(data);
}

const invitationsStatusQuerySchema = z.object({
  status: organizationInvitationStatusSchema.optional(),
});

const sendInviteBodySchema = z.object({
  invitedUserEmail: z.email().max(255),
});

const invitationResponseSchema = z.object({
  invitation: organizationInvitationSchema,
});

type SendInviteBody = ApiRequestBody<"sendInvite">;
type InvitationResponse = ApiJsonResponse<"revokeInvite">;

type GetMyInvitationsErrorStatus = 401;

function getMyInvitationsErrorStatus(
  error: unknown
): GetMyInvitationsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401) return status;

  return null;
}

async function getMyInvitations(
  input: { status?: PanelOrganizationInvitation["status"] } = {}
): Promise<GetOrganizationInvitationsResponse> {
  const { status } = invitationsStatusQuerySchema.parse(input);

  const { data } = await api.get(INVITATIONS_PATH, {
    params: status ? { status } : undefined,
  });

  return organizationInvitationsResponseSchema.parse(data);
}

type GetOrganizationInvitationsErrorStatus = 403 | 401;

function getOrganizationInvitationsErrorStatus(
  error: unknown
): GetOrganizationInvitationsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 403 || status === 401) return status;

  return null;
}

async function getOrganizationInvitations(
  input: { status?: PanelOrganizationInvitation["status"] } = {}
): Promise<GetOrganizationInvitationsResponse> {
  const { status } = invitationsStatusQuerySchema.parse(input);

  const { data } = await api.get(ORGANIZATION_INVITATIONS_PATH, {
    params: status ? { status } : undefined,
  });

  return organizationInvitationsResponseSchema.parse(data);
}

type SendInviteErrorStatus = 400 | 403 | 409 | 401;

function getSendInviteErrorStatus(
  error: unknown
): SendInviteErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (
    status === 400 ||
    status === 403 ||
    status === 409 ||
    status === 401
  ) {
    return status;
  }

  return null;
}

async function sendInvite(input: SendInviteBody): Promise<InvitationResponse> {
  const body = sendInviteBodySchema.parse(input);

  const { data } = await api.post(ORGANIZATION_INVITATIONS_PATH, body);

  return invitationResponseSchema.parse(data);
}

type RevokeInviteErrorStatus = 400 | 403 | 404 | 409 | 401;

function getRevokeInviteErrorStatus(
  error: unknown
): RevokeInviteErrorStatus | null {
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

async function revokeInvite(invitationId: string): Promise<InvitationResponse> {
  const { data } = await api.post(
    `${ORGANIZATION_INVITATIONS_PATH}/${invitationId}/revoke`
  );

  return invitationResponseSchema.parse(data);
}

export {
  ACCEPT_INVITATION_PATH,
  DECLINE_INVITATION_PATH,
  INVITATIONS_PATH,
  ORGANIZATION_INVITATIONS_PATH,
  ORGANIZATION_INVITATION_STATUSES,
  acceptInvite,
  acceptInviteParamsSchema,
  acceptInviteResponseSchema,
  declineInvite,
  getAcceptInviteErrorStatus,
  getDeclineInviteErrorStatus,
  getMyInvitations,
  getMyInvitationsErrorStatus,
  getOrganizationInvitations,
  getOrganizationInvitationsErrorStatus,
  getRevokeInviteErrorStatus,
  getSendInviteErrorStatus,
  invitationResponseSchema,
  organizationInvitationSchema,
  organizationInvitationsResponseSchema,
  organizationInvitationStatusSchema,
  revokeInvite,
  sendInvite,
  sendInviteBodySchema,
};
export type {
  AcceptInviteErrorStatus,
  AcceptInviteParams,
  AcceptInviteResponse,
  DeclineInviteErrorStatus,
  DeclineInviteParams,
  DeclineInviteResponse,
  GetMyInvitationsErrorStatus,
  GetOrganizationInvitationsErrorStatus,
  GetOrganizationInvitationsResponse,
  InvitationResponse,
  OrganizationInvitationWithRelations,
  PanelOrganizationInvitation,
  RevokeInviteErrorStatus,
  SendInviteBody,
  SendInviteErrorStatus,
};
