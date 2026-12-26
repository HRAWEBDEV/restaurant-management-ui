import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import type { UpdateWorkspaceMemberRoleBody } from "../workspace-service";
import {
  WORKSPACES_PATH,
  createWorkspace,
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
} from "../workspace-service";

const ORGANIZATION_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const ORGANIZATION_MEMBER_ID = "c232ab00-9414-11e1-9b23-0800200c9a66";
const USER_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const WORKSPACE_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const WORKSPACE_MEMBER_ID = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const organization = {
  id: ORGANIZATION_ID,
  name: "Bella Vista",
  slug: "bella-vista",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const organizationMembership = {
  id: ORGANIZATION_MEMBER_ID,
  organizationId: ORGANIZATION_ID,
  userId: USER_ID,
  role: "owner",
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: null,
};

const workspace = {
  id: WORKSPACE_ID,
  organizationId: ORGANIZATION_ID,
  name: "Main branch",
  slug: "main-branch",
  description: null,
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  createdBy: USER_ID,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  minorUnits: 2,
};

// The engine's members join embeds the base workspace without the currency's
// minor-unit exponent — only the direct workspace responses carry it.
const membersWorkspace = { ...workspace, minorUnits: undefined };

const workspaceMembership = {
  id: WORKSPACE_MEMBER_ID,
  workspaceId: WORKSPACE_ID,
  organizationMemberId: ORGANIZATION_MEMBER_ID,
  organizationId: ORGANIZATION_ID,
  role: "admin",
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: null,
};

const user = {
  id: USER_ID,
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

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

test("gets the engine workspaces endpoint and returns the parsed response", async () => {
  const response = {
    workspaces: [
      {
        workspace,
        organization,
        member: organizationMembership,
      },
    ],
  };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getWorkspaces();

  expect(api.get).toHaveBeenCalledWith(WORKSPACES_PATH);
  expect(result).toEqual(response);
});

test("rejects when the workspaces list response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { workspaces: [{}] } });

  await expect(getWorkspaces()).rejects.toThrow();
});

test("propagates the workspaces list request errors", async () => {
  api.get.mockRejectedValueOnce(new Error("Request failed with status code 401"));

  await expect(getWorkspaces()).rejects.toThrow("401");
});

test("detects the workspaces list unauthorized error status", () => {
  expect(getWorkspacesErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getWorkspacesErrorStatus(new Error("boom"))).toBeNull();
  expect(getWorkspacesErrorStatus({ response: { status: 401 } })).toBeNull();
  expect(getWorkspacesErrorStatus(axiosErrorWithStatus(404))).toBeNull();
});

test("posts the engine workspaces endpoint and returns the parsed response", async () => {
  const response = { workspace };
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const input = {
    organizationId: ORGANIZATION_ID,
    name: "Main branch",
    description: "Downtown",
    currency: "EUR",
  };
  const result = await createWorkspace(input);

  expect(api.post).toHaveBeenCalledWith(WORKSPACES_PATH, input);
  expect(result).toEqual(response);
});

test("accepts a null workspace in the create response", async () => {
  api.post.mockResolvedValueOnce({ data: { workspace: null } } as AxiosResponse);

  const result = await createWorkspace({
    organizationId: ORGANIZATION_ID,
    name: "Main branch",
  });

  expect(result).toEqual({ workspace: null });
});

test("rejects invalid create workspace input before sending the request", async () => {
  await expect(
    createWorkspace({ organizationId: "not-a-uuid", name: "Main branch" })
  ).rejects.toThrow();
  await expect(
    createWorkspace({ organizationId: ORGANIZATION_ID, name: "" })
  ).rejects.toThrow();
  await expect(
    createWorkspace({
      organizationId: ORGANIZATION_ID,
      name: "Main branch",
      currency: "US",
    })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("detects the create workspace error statuses", () => {
  expect(getCreateWorkspaceErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getCreateWorkspaceErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getCreateWorkspaceErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getCreateWorkspaceErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getCreateWorkspaceErrorStatus(new Error("boom"))).toBeNull();
  expect(
    getCreateWorkspaceErrorStatus({ response: { status: 400 } })
  ).toBeNull();
});

test("gets a workspace by id and returns the parsed response", async () => {
  const response = {
    workspace,
    organization,
    membership: organizationMembership,
    workspaceMembership,
  };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getWorkspace(WORKSPACE_ID);

  expect(api.get).toHaveBeenCalledWith(`${WORKSPACES_PATH}/${WORKSPACE_ID}`);
  expect(result).toEqual(response);
});

test("accepts null workspace and membership rows in the get response", async () => {
  api.get.mockResolvedValueOnce({
    data: {
      workspace: null,
      organization: null,
      membership: null,
      workspaceMembership: null,
    },
  } as AxiosResponse);

  const result = await getWorkspace(WORKSPACE_ID);

  expect(result).toEqual({
    workspace: null,
    organization: null,
    membership: null,
    workspaceMembership: null,
  });
});

test("rejects when the get workspace response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { workspace: {} } });

  await expect(getWorkspace(WORKSPACE_ID)).rejects.toThrow();
});

test("detects the get workspace error statuses", () => {
  expect(getWorkspaceErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getWorkspaceErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getWorkspaceErrorStatus(new Error("boom"))).toBeNull();
  expect(getWorkspaceErrorStatus({ response: { status: 404 } })).toBeNull();
  expect(getWorkspaceErrorStatus(axiosErrorWithStatus(403))).toBeNull();
});

test("patches the engine workspace endpoint and returns the parsed response", async () => {
  const response = { workspace };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const input = { name: "Downtown branch", description: "Renovated" };
  const result = await updateWorkspace(WORKSPACE_ID, input);

  expect(api.patch).toHaveBeenCalledWith(
    `${WORKSPACES_PATH}/${WORKSPACE_ID}`,
    input
  );
  expect(result).toEqual(response);
});

test("sends only the provided fields when updating a workspace", async () => {
  api.patch.mockResolvedValueOnce({
    data: { workspace },
  } as AxiosResponse);

  await updateWorkspace(WORKSPACE_ID, { description: null });

  expect(api.patch).toHaveBeenCalledWith(`${WORKSPACES_PATH}/${WORKSPACE_ID}`, {
    description: null,
  });
});

test("rejects invalid update workspace input before sending the request", async () => {
  await expect(
    updateWorkspace(WORKSPACE_ID, { name: "" })
  ).rejects.toThrow();
  await expect(
    updateWorkspace(WORKSPACE_ID, { currency: "eur" })
  ).rejects.toThrow();
  await expect(
    updateWorkspace(WORKSPACE_ID, { currency: "EURO" })
  ).rejects.toThrow();

  expect(api.patch).not.toHaveBeenCalled();
});

test("detects the update workspace error statuses", () => {
  expect(getUpdateWorkspaceErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getUpdateWorkspaceErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getUpdateWorkspaceErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateWorkspaceErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getUpdateWorkspaceErrorStatus(new Error("boom"))).toBeNull();
});

test("gets the engine workspace members endpoint and returns the parsed response", async () => {
  const response = {
    members: [
      {
        member: workspaceMembership,
        workspace: membersWorkspace,
        organization,
        user,
        addedByUser: null,
      },
    ],
  };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getWorkspaceMembers(WORKSPACE_ID);

  expect(api.get).toHaveBeenCalledWith(
    `${WORKSPACES_PATH}/${WORKSPACE_ID}/members`
  );
  expect(result).toEqual(response);
});

test("rejects when the workspace members response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { members: [{ member: {} }] } });

  await expect(getWorkspaceMembers(WORKSPACE_ID)).rejects.toThrow();
});

test("detects the get workspace members error statuses", () => {
  expect(getWorkspaceMembersErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getWorkspaceMembersErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getWorkspaceMembersErrorStatus(new Error("boom"))).toBeNull();
  expect(
    getWorkspaceMembersErrorStatus({ response: { status: 404 } })
  ).toBeNull();
});

test("patches the engine workspace member role endpoint and returns the parsed response", async () => {
  const response = { member: workspaceMembership };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await updateWorkspaceMemberRole(
    WORKSPACE_ID,
    WORKSPACE_MEMBER_ID,
    { role: "member" }
  );

  expect(api.patch).toHaveBeenCalledWith(
    `${WORKSPACES_PATH}/${WORKSPACE_ID}/members/${WORKSPACE_MEMBER_ID}`,
    { role: "member" }
  );
  expect(result).toEqual(response);
});

test("rejects an invalid workspace member role before sending the request", async () => {
  await expect(
    updateWorkspaceMemberRole(
      WORKSPACE_ID,
      WORKSPACE_MEMBER_ID,
      { role: "owner" } as unknown as UpdateWorkspaceMemberRoleBody
    )
  ).rejects.toThrow();

  expect(api.patch).not.toHaveBeenCalled();
});

test("detects the update workspace member role error statuses", () => {
  expect(getUpdateWorkspaceMemberRoleErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getUpdateWorkspaceMemberRoleErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getUpdateWorkspaceMemberRoleErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateWorkspaceMemberRoleErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getUpdateWorkspaceMemberRoleErrorStatus(new Error("boom"))).toBeNull();
});

test("deletes the engine workspace member endpoint and returns the parsed response", async () => {
  const response = { member: workspaceMembership };
  api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await removeWorkspaceMember(WORKSPACE_ID, WORKSPACE_MEMBER_ID);

  expect(api.delete).toHaveBeenCalledWith(
    `${WORKSPACES_PATH}/${WORKSPACE_ID}/members/${WORKSPACE_MEMBER_ID}`
  );
  expect(result).toEqual(response);
});

test("detects the remove workspace member error statuses", () => {
  expect(getRemoveWorkspaceMemberErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getRemoveWorkspaceMemberErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getRemoveWorkspaceMemberErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getRemoveWorkspaceMemberErrorStatus(new Error("boom"))).toBeNull();
  expect(
    getRemoveWorkspaceMemberErrorStatus(axiosErrorWithStatus(400))
  ).toBeNull();
});

test("deletes the engine leave workspace endpoint and returns the parsed response", async () => {
  const response = { member: workspaceMembership };
  api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await leaveWorkspace(WORKSPACE_ID);

  expect(api.delete).toHaveBeenCalledWith(
    `${WORKSPACES_PATH}/${WORKSPACE_ID}/members/me`
  );
  expect(result).toEqual(response);
});

test("rejects when the leave workspace response does not match the engine schema", async () => {
  api.delete.mockResolvedValueOnce({ data: { member: {} } });

  await expect(leaveWorkspace(WORKSPACE_ID)).rejects.toThrow();
});

test("detects the leave workspace error statuses", () => {
  expect(getLeaveWorkspaceErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getLeaveWorkspaceErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getLeaveWorkspaceErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getLeaveWorkspaceErrorStatus(new Error("boom"))).toBeNull();
  expect(getLeaveWorkspaceErrorStatus(axiosErrorWithStatus(400))).toBeNull();
});
