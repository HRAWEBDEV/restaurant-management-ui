import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  ACCEPT_INVITATION_PATH,
  INVITATIONS_PATH,
  ORGANIZATION_ID_HEADER,
  ORGANIZATION_INVITATIONS_PATH,
  acceptInvite,
  getAcceptInviteErrorStatus,
  getMyInvitations,
  getMyInvitationsErrorStatus,
  getOrganizationInvitations,
  getOrganizationInvitationsErrorStatus,
  getRevokeInviteErrorStatus,
  getSendInviteErrorStatus,
  revokeInvite,
  sendInvite,
} from "../invitation-service";

const organization = {
  id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "Meh",
  slug: "meh",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const invitedByUser = {
  id: "user-1",
  name: "Jane Doe",
  email: "jane@example.com",
  emailVerified: true,
  image: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  username: "jane.doe",
  displayUsername: "jane.doe",
  firstName: "Jane",
  lastName: "Doe",
};

const invitation = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  organizationId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  invitedBy: "user-1",
  invitedUserEmail: "new@example.com",
  status: "pending",
  expiresAt: "2026-12-10T00:00:00.000Z",
  acceptedAt: null,
  createdAt: "2026-12-03T00:00:00.000Z",
};

const invitationsResponse = {
  invitations: [
    { invitation, organization, invitedByUser },
  ],
};

const invitationResponse = { invitation };

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

test("gets the engine invitee inbox endpoint and returns the parsed response", async () => {
  api.get.mockResolvedValueOnce({ data: invitationsResponse } as AxiosResponse);

  const result = await getMyInvitations();

  expect(api.get).toHaveBeenCalledWith(INVITATIONS_PATH, {
    params: undefined,
  });
  expect(result).toEqual(invitationsResponse);
});

test("forwards the optional status filter for the invitee inbox", async () => {
  api.get.mockResolvedValueOnce({
    data: { invitations: [] },
  } as AxiosResponse);

  await getMyInvitations({ status: "pending" });

  expect(api.get).toHaveBeenCalledWith(INVITATIONS_PATH, {
    params: { status: "pending" },
  });
});

test("rejects an unknown status filter before sending the request", async () => {
  await expect(
    getMyInvitations({ status: "bogus" as never })
  ).rejects.toThrow();

  expect(api.get).not.toHaveBeenCalled();
});

test("rejects when the inbox response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { invitations: [{}] } });

  await expect(getMyInvitations()).rejects.toThrow();
});

test("detects the inbox unauthorized error status", () => {
  expect(getMyInvitationsErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getMyInvitationsErrorStatus(new Error("boom"))).toBeNull();
  expect(getMyInvitationsErrorStatus(axiosErrorWithStatus(403))).toBeNull();
});

test("gets the engine organization invitations endpoint with the tenant header", async () => {
  api.get.mockResolvedValueOnce({ data: invitationsResponse } as AxiosResponse);

  const result = await getOrganizationInvitations("f47ac10b-58cc-4372-a567-0e02b2c3d479", {
    status: "pending",
  });

  expect(api.get).toHaveBeenCalledWith(ORGANIZATION_INVITATIONS_PATH, {
    params: { status: "pending" },
    headers: { [ORGANIZATION_ID_HEADER]: "f47ac10b-58cc-4372-a567-0e02b2c3d479" },
  });
  expect(result).toEqual(invitationsResponse);
});

test("detects the organization invitations error statuses", () => {
  expect(
    getOrganizationInvitationsErrorStatus(axiosErrorWithStatus(403))
  ).toBe(403);
  expect(
    getOrganizationInvitationsErrorStatus(axiosErrorWithStatus(401))
  ).toBe(401);
  expect(
    getOrganizationInvitationsErrorStatus(new Error("boom"))
  ).toBeNull();
});

test("posts the engine send invite endpoint with the tenant header", async () => {
  api.post.mockResolvedValueOnce({
    data: invitationResponse,
  } as AxiosResponse);

  const result = await sendInvite("f47ac10b-58cc-4372-a567-0e02b2c3d479", {
    invitedUserEmail: "new@example.com",
  });

  expect(api.post).toHaveBeenCalledWith(
    ORGANIZATION_INVITATIONS_PATH,
    { invitedUserEmail: "new@example.com" },
    { headers: { [ORGANIZATION_ID_HEADER]: "f47ac10b-58cc-4372-a567-0e02b2c3d479" } }
  );
  expect(result).toEqual(invitationResponse);
});

test("rejects invalid invite input before sending the request", async () => {
  await expect(
    sendInvite("f47ac10b-58cc-4372-a567-0e02b2c3d479", { invitedUserEmail: "not-an-email" })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("rejects when the send invite response does not match the engine schema", async () => {
  api.post.mockResolvedValueOnce({ data: { invitation: {} } });

  await expect(
    sendInvite("f47ac10b-58cc-4372-a567-0e02b2c3d479", { invitedUserEmail: "new@example.com" })
  ).rejects.toThrow();
});

test("detects the send invite error statuses", () => {
  expect(getSendInviteErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getSendInviteErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getSendInviteErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getSendInviteErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getSendInviteErrorStatus(new Error("boom"))).toBeNull();
  expect(getSendInviteErrorStatus(axiosErrorWithStatus(404))).toBeNull();
});

test("posts the engine revoke invite endpoint with the tenant header", async () => {
  api.post.mockResolvedValueOnce({
    data: invitationResponse,
  } as AxiosResponse);

  const invitationId = invitation.id;
  const result = await revokeInvite("f47ac10b-58cc-4372-a567-0e02b2c3d479", invitationId);

  expect(api.post).toHaveBeenCalledWith(
    `${ORGANIZATION_INVITATIONS_PATH}/${invitationId}/revoke`,
    undefined,
    { headers: { [ORGANIZATION_ID_HEADER]: "f47ac10b-58cc-4372-a567-0e02b2c3d479" } }
  );
  expect(result).toEqual(invitationResponse);
});

test("detects the revoke invite error statuses", () => {
  expect(getRevokeInviteErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getRevokeInviteErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getRevokeInviteErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getRevokeInviteErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getRevokeInviteErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getRevokeInviteErrorStatus(new Error("boom"))).toBeNull();
});

test("posts the engine accept invitation endpoint with path ids", async () => {
  api.post.mockResolvedValueOnce({
    data: {
      invitation: { ...invitation, status: "accepted" },
      member: {
        id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
        organizationId: organization.id,
        userId: invitedByUser.id,
        role: "member",
        joinedAt: "2026-12-05T00:00:00.000Z",
        addedBy: null,
      },
    },
  } as AxiosResponse);

  const result = await acceptInvite({
    organizationId: organization.id,
    invitationId: invitation.id,
  });

  expect(api.post).toHaveBeenCalledWith(
    `${ACCEPT_INVITATION_PATH}/${organization.id}/invitations/${invitation.id}/accept`
  );
  expect(result.invitation.status).toBe("accepted");
});

test("rejects invalid accept invitation input before sending the request", async () => {
  await expect(
    acceptInvite({
      organizationId: "not-a-uuid",
      invitationId: invitation.id,
    })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("rejects when the accept invitation response does not match the engine schema", async () => {
  api.post.mockResolvedValueOnce({ data: { invitation: {} } });

  await expect(
    acceptInvite({
      organizationId: organization.id,
      invitationId: invitation.id,
    })
  ).rejects.toThrow();
});

test("detects the accept invitation error statuses", () => {
  expect(getAcceptInviteErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getAcceptInviteErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getAcceptInviteErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getAcceptInviteErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getAcceptInviteErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getAcceptInviteErrorStatus(new Error("boom"))).toBeNull();
});
