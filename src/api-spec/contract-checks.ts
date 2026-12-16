// Contract checks between the hand-written zod schemas (the runtime
// validation layer inside the feature services) and the generated OpenAPI
// types (src/api/generated/api.d.ts, produced from
// src/api-spec/engine-openapi.json by `npm run api:generate`).
//
// Each check below is a concrete pair: the zod schema's inferred output and
// the generated OpenAPI type it mirrors must remain mutually assignable.
// Each check is written out explicitly (no shared generic wrapper) so every
// assertion evaluates against concrete types and fails on its own line,
// naming the operation through the property key. Update the zod schema (or
// the generated snapshot) — never this file — when a check fails.
//
// Mutually-assignability catches required fields added/removed/retyped by the
// engine, nullability and enum changes, and nested entity drift. It cannot
// catch the engine gaining *optional* request-body fields (optional-target
// assignability tolerates them) — check the snapshot diff in review for
// those. Multipart bodies (user image, organization logo) are excluded: the
// generated document renders binary fields as `string`, while the schemas
// intentionally use `z.file()`.

import type { z } from "zod";

import type {
  ApiJsonResponse,
  ApiPathParams,
  ApiRequestBody,
} from "@/api-spec/api-operations";
import type {
  createWorkspaceBodySchema,
  workspaceMemberResponseSchema,
  workspaceMembersResponseSchema,
  workspaceResponseSchema,
  workspaceWithMembershipResponseSchema,
  workspacesResponseSchema,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import type {
  addWorkspaceMemberBodySchema,
  updateWorkspaceBodySchema,
  updateWorkspaceMemberRoleBodySchema,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import type { getPermissionsResponseSchema } from "@/app/[lang]/(panel)/workspaces/services/permission-service";
import type {
  changePasswordBodySchema,
  changePasswordResponseSchema,
  listSessionsResponseSchema,
  revokeSessionBodySchema,
  revokeSessionResponseSchema,
  userResponseSchema,
} from "@/app/[lang]/(panel)/user/services/user-service";
import type {
  createOrganizationAccountBodySchema,
  createOrganizationAccountResponseSchema,
  createOrganizationUserBodySchema,
  createOrganizationUserResponseSchema,
  organizationMemberResponseSchema,
  organizationMembersResponseSchema,
  organizationWithMembershipResponseSchema,
  organizationsResponseSchema,
  updateOrganizationBodySchema,
  updateOrganizationMemberRoleBodySchema,
  updateOrganizationResponseSchema,
} from "@/app/[lang]/(panel)/organizations/services/organization-service";
import type {
  acceptInviteParamsSchema,
  acceptInviteResponseSchema,
  invitationResponseSchema,
  organizationInvitationsResponseSchema,
  sendInviteBodySchema,
} from "@/app/[lang]/(panel)/user/services/invitation-service";
import type {
  signInWithEmailResponseSchema,
  signOutResponseSchema,
} from "@/app/[lang]/(auth)/services/sign-in-service";
import type { createAccountResponseSchema } from "@/app/[lang]/(auth)/services/sign-up-service";

type Extends<A, B> = A extends B ? true : false;

type Assert<T extends true> = T;

type WorkspaceChecks = {
  getWorkspaces: [
    Assert<Extends<z.infer<typeof workspacesResponseSchema>, ApiJsonResponse<"getWorkspaces">>>,
    Assert<Extends<ApiJsonResponse<"getWorkspaces">, z.infer<typeof workspacesResponseSchema>>>,
  ];
  getWorkspaceById: [
    Assert<Extends<z.infer<typeof workspaceWithMembershipResponseSchema>, ApiJsonResponse<"getWorkspaceById">>>,
    Assert<Extends<ApiJsonResponse<"getWorkspaceById">, z.infer<typeof workspaceWithMembershipResponseSchema>>>,
  ];
  getWorkspaceMembers: [
    Assert<Extends<z.infer<typeof workspaceMembersResponseSchema>, ApiJsonResponse<"getWorkspaceMembers">>>,
    Assert<Extends<ApiJsonResponse<"getWorkspaceMembers">, z.infer<typeof workspaceMembersResponseSchema>>>,
  ];
  createWorkspaceResponse: [
    Assert<Extends<z.infer<typeof workspaceResponseSchema>, ApiJsonResponse<"createWorkspace", 201>>>,
    Assert<Extends<ApiJsonResponse<"createWorkspace", 201>, z.infer<typeof workspaceResponseSchema>>>,
  ];
  updateWorkspaceResponse: [
    Assert<Extends<z.infer<typeof workspaceResponseSchema>, ApiJsonResponse<"updateWorkspace">>>,
    Assert<Extends<ApiJsonResponse<"updateWorkspace">, z.infer<typeof workspaceResponseSchema>>>,
  ];
  workspaceMemberResponse: [
    Assert<Extends<z.infer<typeof workspaceMemberResponseSchema>, ApiJsonResponse<"updateWorkspaceMemberRole">>>,
    Assert<Extends<ApiJsonResponse<"updateWorkspaceMemberRole">, z.infer<typeof workspaceMemberResponseSchema>>>,
  ];
  createWorkspaceBody: [
    Assert<Extends<z.infer<typeof createWorkspaceBodySchema>, ApiRequestBody<"createWorkspace">>>,
    Assert<Extends<ApiRequestBody<"createWorkspace">, z.infer<typeof createWorkspaceBodySchema>>>,
  ];
  updateWorkspaceBody: [
    Assert<Extends<z.infer<typeof updateWorkspaceBodySchema>, ApiRequestBody<"updateWorkspace">>>,
    Assert<Extends<ApiRequestBody<"updateWorkspace">, z.infer<typeof updateWorkspaceBodySchema>>>,
  ];
  addWorkspaceMemberBody: [
    Assert<Extends<z.infer<typeof addWorkspaceMemberBodySchema>, ApiRequestBody<"addWorkspaceMember">>>,
    Assert<Extends<ApiRequestBody<"addWorkspaceMember">, z.infer<typeof addWorkspaceMemberBodySchema>>>,
  ];
  updateWorkspaceMemberRoleBody: [
    Assert<Extends<z.infer<typeof updateWorkspaceMemberRoleBodySchema>, ApiRequestBody<"updateWorkspaceMemberRole">>>,
    Assert<Extends<ApiRequestBody<"updateWorkspaceMemberRole">, z.infer<typeof updateWorkspaceMemberRoleBodySchema>>>,
  ];
};

type PermissionsChecks = {
  getPermissions: [
    Assert<Extends<z.infer<typeof getPermissionsResponseSchema>, ApiJsonResponse<"getPermissions">>>,
    Assert<Extends<ApiJsonResponse<"getPermissions">, z.infer<typeof getPermissionsResponseSchema>>>,
  ];
};

type UserChecks = {
  getUserInfo: [
    Assert<Extends<z.infer<typeof userResponseSchema>, ApiJsonResponse<"getUserInfo">>>,
    Assert<Extends<ApiJsonResponse<"getUserInfo">, z.infer<typeof userResponseSchema>>>,
  ];
  updateUserInfoResponse: [
    Assert<Extends<z.infer<typeof userResponseSchema>, ApiJsonResponse<"updateUserInfo">>>,
    Assert<Extends<ApiJsonResponse<"updateUserInfo">, z.infer<typeof userResponseSchema>>>,
  ];
  updateUserImageResponse: [
    Assert<Extends<z.infer<typeof userResponseSchema>, ApiJsonResponse<"updateUserImage">>>,
    Assert<Extends<ApiJsonResponse<"updateUserImage">, z.infer<typeof userResponseSchema>>>,
  ];
  changePasswordResponse: [
    Assert<Extends<z.infer<typeof changePasswordResponseSchema>, ApiJsonResponse<"changePassword">>>,
    Assert<Extends<ApiJsonResponse<"changePassword">, z.infer<typeof changePasswordResponseSchema>>>,
  ];
  changePasswordBody: [
    Assert<Extends<z.infer<typeof changePasswordBodySchema>, ApiRequestBody<"changePassword">>>,
    Assert<Extends<ApiRequestBody<"changePassword">, z.infer<typeof changePasswordBodySchema>>>,
  ];
  listSessions: [
    Assert<Extends<z.infer<typeof listSessionsResponseSchema>, ApiJsonResponse<"listSessions">>>,
    Assert<Extends<ApiJsonResponse<"listSessions">, z.infer<typeof listSessionsResponseSchema>>>,
  ];
  revokeSessionResponse: [
    Assert<Extends<z.infer<typeof revokeSessionResponseSchema>, ApiJsonResponse<"revokeSession">>>,
    Assert<Extends<ApiJsonResponse<"revokeSession">, z.infer<typeof revokeSessionResponseSchema>>>,
  ];
  revokeSessionBody: [
    Assert<Extends<z.infer<typeof revokeSessionBodySchema>, ApiRequestBody<"revokeSession">>>,
    Assert<Extends<ApiRequestBody<"revokeSession">, z.infer<typeof revokeSessionBodySchema>>>,
  ];
};

type OrganizationChecks = {
  getOrganizations: [
    Assert<Extends<z.infer<typeof organizationsResponseSchema>, ApiJsonResponse<"getOrganizations">>>,
    Assert<Extends<ApiJsonResponse<"getOrganizations">, z.infer<typeof organizationsResponseSchema>>>,
  ];
  getOrganizationById: [
    Assert<Extends<z.infer<typeof organizationWithMembershipResponseSchema>, ApiJsonResponse<"getOrganizationById">>>,
    Assert<Extends<ApiJsonResponse<"getOrganizationById">, z.infer<typeof organizationWithMembershipResponseSchema>>>,
  ];
  getOrganizationMembers: [
    Assert<Extends<z.infer<typeof organizationMembersResponseSchema>, ApiJsonResponse<"getOrganizationMembers">>>,
    Assert<Extends<ApiJsonResponse<"getOrganizationMembers">, z.infer<typeof organizationMembersResponseSchema>>>,
  ];
  updateOrganizationResponse: [
    Assert<Extends<z.infer<typeof updateOrganizationResponseSchema>, ApiJsonResponse<"updateOrganization">>>,
    Assert<Extends<ApiJsonResponse<"updateOrganization">, z.infer<typeof updateOrganizationResponseSchema>>>,
  ];
  updateOrganizationLogoResponse: [
    Assert<Extends<z.infer<typeof updateOrganizationResponseSchema>, ApiJsonResponse<"updateOrganizationLogo">>>,
    Assert<Extends<ApiJsonResponse<"updateOrganizationLogo">, z.infer<typeof updateOrganizationResponseSchema>>>,
  ];
  organizationMemberResponse: [
    Assert<Extends<z.infer<typeof organizationMemberResponseSchema>, ApiJsonResponse<"updateOrganizationMemberRole">>>,
    Assert<Extends<ApiJsonResponse<"updateOrganizationMemberRole">, z.infer<typeof organizationMemberResponseSchema>>>,
  ];
  createOrganizationAccountResponse: [
    Assert<Extends<z.infer<typeof createOrganizationAccountResponseSchema>, ApiJsonResponse<"createAccount", 201>>>,
    Assert<Extends<ApiJsonResponse<"createAccount", 201>, z.infer<typeof createOrganizationAccountResponseSchema>>>,
  ];
  createOrganizationUserResponse: [
    Assert<Extends<z.infer<typeof createOrganizationUserResponseSchema>, ApiJsonResponse<"createOrganizationUser", 201>>>,
    Assert<Extends<ApiJsonResponse<"createOrganizationUser", 201>, z.infer<typeof createOrganizationUserResponseSchema>>>,
  ];
  updateOrganizationBody: [
    Assert<Extends<z.infer<typeof updateOrganizationBodySchema>, ApiRequestBody<"updateOrganization">>>,
    Assert<Extends<ApiRequestBody<"updateOrganization">, z.infer<typeof updateOrganizationBodySchema>>>,
  ];
  updateOrganizationMemberRoleBody: [
    Assert<Extends<z.infer<typeof updateOrganizationMemberRoleBodySchema>, ApiRequestBody<"updateOrganizationMemberRole">>>,
    Assert<Extends<ApiRequestBody<"updateOrganizationMemberRole">, z.infer<typeof updateOrganizationMemberRoleBodySchema>>>,
  ];
  createOrganizationAccountBody: [
    Assert<Extends<z.infer<typeof createOrganizationAccountBodySchema>, ApiRequestBody<"createAccount">>>,
    Assert<Extends<ApiRequestBody<"createAccount">, z.infer<typeof createOrganizationAccountBodySchema>>>,
  ];
  createOrganizationUserBody: [
    Assert<Extends<z.infer<typeof createOrganizationUserBodySchema>, ApiRequestBody<"createOrganizationUser">>>,
    Assert<Extends<ApiRequestBody<"createOrganizationUser">, z.infer<typeof createOrganizationUserBodySchema>>>,
  ];
};

type InvitationChecks = {
  getMyInvitations: [
    Assert<Extends<z.infer<typeof organizationInvitationsResponseSchema>, ApiJsonResponse<"getMyInvitations">>>,
    Assert<Extends<ApiJsonResponse<"getMyInvitations">, z.infer<typeof organizationInvitationsResponseSchema>>>,
  ];
  getOrganizationInvitations: [
    Assert<Extends<z.infer<typeof organizationInvitationsResponseSchema>, ApiJsonResponse<"getOrganizationInvitations">>>,
    Assert<Extends<ApiJsonResponse<"getOrganizationInvitations">, z.infer<typeof organizationInvitationsResponseSchema>>>,
  ];
  acceptInviteResponse: [
    Assert<Extends<z.infer<typeof acceptInviteResponseSchema>, ApiJsonResponse<"acceptInvite">>>,
    Assert<Extends<ApiJsonResponse<"acceptInvite">, z.infer<typeof acceptInviteResponseSchema>>>,
  ];
  declineInviteResponse: [
    Assert<Extends<z.infer<typeof invitationResponseSchema>, ApiJsonResponse<"declineInvite">>>,
    Assert<Extends<ApiJsonResponse<"declineInvite">, z.infer<typeof invitationResponseSchema>>>,
  ];
  sendInviteResponse: [
    Assert<Extends<z.infer<typeof invitationResponseSchema>, ApiJsonResponse<"sendInvite", 201>>>,
    Assert<Extends<ApiJsonResponse<"sendInvite", 201>, z.infer<typeof invitationResponseSchema>>>,
  ];
  revokeInviteResponse: [
    Assert<Extends<z.infer<typeof invitationResponseSchema>, ApiJsonResponse<"revokeInvite">>>,
    Assert<Extends<ApiJsonResponse<"revokeInvite">, z.infer<typeof invitationResponseSchema>>>,
  ];
  sendInviteBody: [
    Assert<Extends<z.infer<typeof sendInviteBodySchema>, ApiRequestBody<"sendInvite">>>,
    Assert<Extends<ApiRequestBody<"sendInvite">, z.infer<typeof sendInviteBodySchema>>>,
  ];
  acceptInviteParams: [
    Assert<Extends<z.infer<typeof acceptInviteParamsSchema>, ApiPathParams<"acceptInvite">>>,
    Assert<Extends<ApiPathParams<"acceptInvite">, z.infer<typeof acceptInviteParamsSchema>>>,
  ];
};

type SignInChecks = {
  signInWithEmail: [
    Assert<Extends<z.infer<typeof signInWithEmailResponseSchema>, ApiJsonResponse<"signInWithEmail">>>,
    Assert<Extends<ApiJsonResponse<"signInWithEmail">, z.infer<typeof signInWithEmailResponseSchema>>>,
  ];
  signOut: [
    Assert<Extends<z.infer<typeof signOutResponseSchema>, ApiJsonResponse<"signOut">>>,
    Assert<Extends<ApiJsonResponse<"signOut">, z.infer<typeof signOutResponseSchema>>>,
  ];
};

type SignUpChecks = {
  createAccountResponse: [
    Assert<Extends<z.infer<typeof createAccountResponseSchema>, ApiJsonResponse<"createAccountWithOrganization", 201>>>,
    Assert<Extends<ApiJsonResponse<"createAccountWithOrganization", 201>, z.infer<typeof createAccountResponseSchema>>>,
  ];
};

export type ContractChecks = [
  WorkspaceChecks,
  PermissionsChecks,
  UserChecks,
  OrganizationChecks,
  InvitationChecks,
  SignInChecks,
  SignUpChecks,
];
