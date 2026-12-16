import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import type { UpdateOrganizationMemberRoleBody } from "../organization-service";
import {
  ORGANIZATION_ACCOUNT_PATH,
  ORGANIZATION_LOGO_MAX_SIZE,
  ORGANIZATION_USERS_PATH,
  ORGANIZATIONS_PATH,
  createOrganizationAccount,
  createOrganizationUser,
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
  removeOrganizationMember,
  updateOrganization,
  updateOrganizationLogo,
  updateOrganizationMemberRole,
} from "../organization-service";

const ORGANIZATION_ID = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const ORGANIZATION_MEMBER_ID = "c232ab00-9414-11e1-9b23-0800200c9a66";
const USER_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

const organization = {
  id: ORGANIZATION_ID,
  name: "Bella Vista",
  slug: "bella-vista",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const membership = {
  id: ORGANIZATION_MEMBER_ID,
  organizationId: ORGANIZATION_ID,
  userId: USER_ID,
  role: "owner",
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

const workspace = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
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

function createImageFile(
  options: Partial<{ type: string; size: number }> = {}
): File {
  const { type = "image/png", size = 10 } = options;

  return new File([new ArrayBuffer(size)], "logo.png", { type });
}

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

test("gets the engine organizations endpoint and returns the parsed response", async () => {
  const response = { organizations: [organization] };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getOrganizations();

  expect(api.get).toHaveBeenCalledWith(ORGANIZATIONS_PATH);
  expect(result).toEqual(response);
});

test("rejects when the organizations list response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { organizations: [{}] } });

  await expect(getOrganizations()).rejects.toThrow();
});

test("propagates the organizations list request errors", async () => {
  api.get.mockRejectedValueOnce(new Error("Request failed with status code 401"));

  await expect(getOrganizations()).rejects.toThrow("401");
});

test("detects the organizations list unauthorized error status", () => {
  expect(getOrganizationsErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getOrganizationsErrorStatus(new Error("boom"))).toBeNull();
  expect(getOrganizationsErrorStatus({ response: { status: 401 } })).toBeNull();
  expect(getOrganizationsErrorStatus(axiosErrorWithStatus(404))).toBeNull();
});

test("gets an organization by id and returns the parsed response", async () => {
  const response = { organization, membership };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getOrganization(ORGANIZATION_ID);

  expect(api.get).toHaveBeenCalledWith(`${ORGANIZATIONS_PATH}/${ORGANIZATION_ID}`);
  expect(result).toEqual(response);
});

test("accepts a null organization and membership in the get response", async () => {
  api.get.mockResolvedValueOnce({
    data: { organization: null, membership: null },
  } as AxiosResponse);

  const result = await getOrganization(ORGANIZATION_ID);

  expect(result).toEqual({ organization: null, membership: null });
});

test("rejects when the get organization response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { organization: {} } });

  await expect(getOrganization(ORGANIZATION_ID)).rejects.toThrow();
});

test("detects the get organization error statuses", () => {
  expect(getOrganizationErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getOrganizationErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getOrganizationErrorStatus(new Error("boom"))).toBeNull();
  expect(getOrganizationErrorStatus({ response: { status: 404 } })).toBeNull();
  expect(getOrganizationErrorStatus(axiosErrorWithStatus(403))).toBeNull();
});

test("returns the full member view for organization members", async () => {
  const response = {
    members: [
      {
        member: membership,
        organization,
        user,
        addedByUser: null,
      },
    ],
  };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getOrganizationMembers(ORGANIZATION_ID);

  expect(api.get).toHaveBeenCalledWith(
    `${ORGANIZATIONS_PATH}/${ORGANIZATION_ID}/members`
  );
  expect(result).toEqual(response);
});

test("returns the limited member view for signed in non-members", async () => {
  const response = {
    members: [{ user: { firstName: "Jane", lastName: "Doe", email: "jane@example.com" } }],
  };
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getOrganizationMembers(ORGANIZATION_ID);

  expect(result).toEqual(response);
});

test("rejects when the members response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { members: [{ member: {} }] } });

  await expect(getOrganizationMembers(ORGANIZATION_ID)).rejects.toThrow();
});

test("detects the get organization members error statuses", () => {
  expect(getOrganizationMembersErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getOrganizationMembersErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getOrganizationMembersErrorStatus(new Error("boom"))).toBeNull();
  expect(
    getOrganizationMembersErrorStatus({ response: { status: 404 } })
  ).toBeNull();
});

test("patches the engine organization endpoint and returns the parsed response", async () => {
  const response = { organization };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const input = { name: "Bella Vista Due", description: "Updated" };
  const result = await updateOrganization(ORGANIZATION_ID, input);

  expect(api.patch).toHaveBeenCalledWith(
    `${ORGANIZATIONS_PATH}/${ORGANIZATION_ID}`,
    input
  );
  expect(result).toEqual(response);
});

test("sends only the provided fields when updating an organization", async () => {
  api.patch.mockResolvedValueOnce({
    data: { organization },
  } as AxiosResponse);

  await updateOrganization(ORGANIZATION_ID, { name: "Bella Vista Due" });

  expect(api.patch).toHaveBeenCalledWith(
    `${ORGANIZATIONS_PATH}/${ORGANIZATION_ID}`,
    { name: "Bella Vista Due" }
  );
});

test("rejects invalid update input before sending the request", async () => {
  await expect(
    updateOrganization(ORGANIZATION_ID, { name: "" })
  ).rejects.toThrow();

  expect(api.patch).not.toHaveBeenCalled();
});

test("propagates update organization request errors", async () => {
  api.patch.mockRejectedValueOnce(new Error("Request failed with status code 403"));

  await expect(
    updateOrganization(ORGANIZATION_ID, { name: "Bella Vista Due" })
  ).rejects.toThrow("403");
});

test("detects the update organization error statuses", () => {
  expect(getUpdateOrganizationErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getUpdateOrganizationErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getUpdateOrganizationErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateOrganizationErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getUpdateOrganizationErrorStatus(new Error("boom"))).toBeNull();
  expect(
    getUpdateOrganizationErrorStatus({ response: { status: 400 } })
  ).toBeNull();
});

test("puts a multipart form to the engine organization logo endpoint", async () => {
  api.put.mockResolvedValueOnce({
    data: { organization },
  } as AxiosResponse);

  const logo = createImageFile();
  const result = await updateOrganizationLogo(ORGANIZATION_ID, { logo });

  expect(api.put).toHaveBeenCalledTimes(1);
  expect(api.put.mock.calls[0][0]).toBe(
    `${ORGANIZATIONS_PATH}/${ORGANIZATION_ID}/logo`
  );
  const body = api.put.mock.calls[0][1] as FormData;
  expect(body).toBeInstanceOf(FormData);
  expect(body.get("logo")).toBe(logo);
  expect(result).toEqual({ organization });
});

test("rejects unsupported logo file types before sending the request", async () => {
  await expect(
    updateOrganizationLogo(ORGANIZATION_ID, {
      logo: createImageFile({ type: "image/gif" }),
    })
  ).rejects.toThrow();

  expect(api.put).not.toHaveBeenCalled();
});

test("rejects logo files larger than the engine limit before sending the request", async () => {
  await expect(
    updateOrganizationLogo(ORGANIZATION_ID, {
      logo: createImageFile({ size: ORGANIZATION_LOGO_MAX_SIZE + 1 }),
    })
  ).rejects.toThrow();

  expect(api.put).not.toHaveBeenCalled();
});

test("detects the update organization logo error statuses", () => {
  expect(getUpdateOrganizationLogoErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getUpdateOrganizationLogoErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getUpdateOrganizationLogoErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateOrganizationLogoErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getUpdateOrganizationLogoErrorStatus(new Error("boom"))).toBeNull();
  expect(
    getUpdateOrganizationLogoErrorStatus({ response: { status: 400 } })
  ).toBeNull();
});

test("patches the engine member role endpoint and returns the parsed response", async () => {
  const response = { member: membership };
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await updateOrganizationMemberRole(ORGANIZATION_ID, ORGANIZATION_MEMBER_ID, {
    role: "admin",
  });

  expect(api.patch).toHaveBeenCalledWith(
    `${ORGANIZATIONS_PATH}/${ORGANIZATION_ID}/members/${ORGANIZATION_MEMBER_ID}`,
    { role: "admin" }
  );
  expect(result).toEqual(response);
});

test("rejects an invalid organization member role before sending the request", async () => {
  await expect(
    updateOrganizationMemberRole(
      ORGANIZATION_ID,
      ORGANIZATION_MEMBER_ID,
      { role: "boss" } as unknown as UpdateOrganizationMemberRoleBody
    )
  ).rejects.toThrow();

  expect(api.patch).not.toHaveBeenCalled();
});

test("detects the update organization member role error statuses", () => {
  expect(getUpdateOrganizationMemberRoleErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getUpdateOrganizationMemberRoleErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getUpdateOrganizationMemberRoleErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getUpdateOrganizationMemberRoleErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getUpdateOrganizationMemberRoleErrorStatus(new Error("boom"))).toBeNull();
});

test("deletes the engine organization member endpoint and returns the parsed response", async () => {
  const response = { member: membership };
  api.delete.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await removeOrganizationMember(
    ORGANIZATION_ID,
    ORGANIZATION_MEMBER_ID
  );

  expect(api.delete).toHaveBeenCalledWith(
    `${ORGANIZATIONS_PATH}/${ORGANIZATION_ID}/members/${ORGANIZATION_MEMBER_ID}`
  );
  expect(result).toEqual(response);
});

test("detects the remove organization member error statuses", () => {
  expect(getRemoveOrganizationMemberErrorStatus(axiosErrorWithStatus(403))).toBe(403);
  expect(getRemoveOrganizationMemberErrorStatus(axiosErrorWithStatus(404))).toBe(404);
  expect(getRemoveOrganizationMemberErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getRemoveOrganizationMemberErrorStatus(new Error("boom"))).toBeNull();
  expect(
    getRemoveOrganizationMemberErrorStatus(axiosErrorWithStatus(400))
  ).toBeNull();
});

test("posts the engine account endpoint and returns the parsed response", async () => {
  const response = { organization, workspace };
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const input = {
    organization: { name: "Bella Vista", description: "Italian kitchen" },
    workspace: { name: "Main branch" },
  };
  const result = await createOrganizationAccount(input);

  expect(api.post).toHaveBeenCalledWith(ORGANIZATION_ACCOUNT_PATH, input);
  expect(result).toEqual(response);
});

test("sends only the organization when no workspace is provided", async () => {
  api.post.mockResolvedValueOnce({
    data: { organization, workspace },
  } as AxiosResponse);

  await createOrganizationAccount({ organization: { name: "Bella Vista" } });

  expect(api.post).toHaveBeenCalledWith(ORGANIZATION_ACCOUNT_PATH, {
    organization: { name: "Bella Vista" },
  });
});

test("rejects invalid account input before sending the request", async () => {
  await expect(
    createOrganizationAccount({ organization: { name: "" } })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("detects the create organization account error status", () => {
  expect(
    getCreateOrganizationAccountErrorStatus(axiosErrorWithStatus(400))
  ).toBe(400);
  expect(
    getCreateOrganizationAccountErrorStatus(new Error("boom"))
  ).toBeNull();
  expect(
    getCreateOrganizationAccountErrorStatus({ response: { status: 400 } })
  ).toBeNull();
  expect(
    getCreateOrganizationAccountErrorStatus(axiosErrorWithStatus(401))
  ).toBeNull();
});

const organizationUserWorkspaceMember = {
  id: "5f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: workspace.id,
  organizationMemberId: ORGANIZATION_MEMBER_ID,
  organizationId: ORGANIZATION_ID,
  role: "member",
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: USER_ID,
};

test("posts the engine organization users endpoint and returns the parsed response", async () => {
  const response = {
    user,
    member: membership,
    workspaceMember: organizationUserWorkspaceMember,
  };
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const input = {
    name: "Jane Doe",
    firstName: "Jane",
    lastName: "Doe",
    username: "jane.doe",
    email: "jane@example.com",
    password: "supersecret",
    workspaceId: workspace.id,
  };
  const result = await createOrganizationUser(input);

  expect(api.post).toHaveBeenCalledWith(ORGANIZATION_USERS_PATH, input);
  expect(result).toEqual(response);
});

test("sends the user without username or workspaceId when not provided", async () => {
  api.post.mockResolvedValueOnce({
    data: { user, member: membership, workspaceMember: null },
  } as AxiosResponse);

  await createOrganizationUser({
    name: "Jane Doe",
    firstName: "Jane",
    lastName: "Doe",
    email: "jane@example.com",
    password: "supersecret",
  });

  expect(api.post).toHaveBeenCalledWith(ORGANIZATION_USERS_PATH, {
    name: "Jane Doe",
    firstName: "Jane",
    lastName: "Doe",
    email: "jane@example.com",
    password: "supersecret",
  });
});

test("rejects invalid user input before sending the request", async () => {
  await expect(
    createOrganizationUser({
      name: "",
      firstName: "Jane",
      lastName: "Doe",
      email: "not-an-email",
      password: "short",
    })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("rejects when the create user response does not match the engine schema", async () => {
  api.post.mockResolvedValueOnce({
    data: { user: {}, member: membership, workspaceMember: null },
  });

  await expect(
    createOrganizationUser({
      name: "Jane Doe",
      firstName: "Jane",
      lastName: "Doe",
      email: "jane@example.com",
      password: "supersecret",
    })
  ).rejects.toThrow();
});

test("detects the create organization user error statuses", () => {
  expect(
    getCreateOrganizationUserErrorStatus(axiosErrorWithStatus(400))
  ).toBe(400);
  expect(
    getCreateOrganizationUserErrorStatus(axiosErrorWithStatus(401))
  ).toBe(401);
  expect(
    getCreateOrganizationUserErrorStatus(axiosErrorWithStatus(403))
  ).toBe(403);
  expect(
    getCreateOrganizationUserErrorStatus(axiosErrorWithStatus(404))
  ).toBe(404);
  expect(
    getCreateOrganizationUserErrorStatus(axiosErrorWithStatus(409))
  ).toBe(409);
  expect(getCreateOrganizationUserErrorStatus(new Error("boom"))).toBeNull();
  expect(
    getCreateOrganizationUserErrorStatus({ response: { status: 409 } })
  ).toBeNull();
});
