import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { post: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  CREATE_ACCOUNT_PATH,
  createAccount,
  toCreateAccountBody,
} from "../sign-up-service";

const user = {
  id: "user-1",
  name: "Jane Doe",
  email: "jane@example.com",
  emailVerified: false,
  image: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  username: null,
  displayUsername: null,
  firstName: "Jane",
  lastName: "Doe",
};

const organization = {
  id: "0b8f6c1e-1c1a-4a5a-9a4a-9b9b9b9b9b9b",
  name: "Bella Vista",
  slug: "bella-vista",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const workspace = {
  id: "1c9f7d2f-2d2b-4b6b-8b5b-0c0c0c0c0c0c",
  organizationId: organization.id,
  name: "Main branch",
  slug: "main-branch",
  description: null,
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  createdBy: user.id,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  minorUnits: 2,
};

const response = { user, organization, workspace };

const input = {
  firstName: "Jane",
  lastName: "Doe",
  username: "",
  email: "jane@example.com",
  password: "supersecret",
  organizationName: "Bella Vista",
  organizationDescription: "",
  workspaceName: "Main branch",
  workspaceDescription: "",
  workspaceCurrency: "",
};

test("maps form values onto the engine create-account contract", () => {
  const body = toCreateAccountBody(input);

  expect(body.user.name).toBe("Jane Doe");
  expect(body.user.username).toBeUndefined();
  expect(body.organization.name).toBe("Bella Vista");
  expect(body.organization.description).toBeUndefined();
  expect(body.workspace).toEqual({ name: "Main branch" });
});

test("omits the workspace when no workspace name was provided", () => {
  const body = toCreateAccountBody({
    ...input,
    workspaceName: "",
    workspaceDescription: "ignored without a name",
    workspaceCurrency: "EUR",
  });

  expect(body.workspace).toBeUndefined();
});

test("sends the workspace currency only when one was provided", () => {
  const withoutCurrency = toCreateAccountBody(input);
  const withCurrency = toCreateAccountBody({
    ...input,
    workspaceCurrency: "EUR",
  });

  expect(withoutCurrency.workspace).toEqual({ name: "Main branch" });
  expect(withCurrency.workspace).toEqual({
    name: "Main branch",
    currency: "EUR",
  });
});

test("posts to the engine create-account endpoint and returns the parsed response", async () => {
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await createAccount(input);

  expect(api.post).toHaveBeenCalledWith(CREATE_ACCOUNT_PATH, {
    user: {
      name: "Jane Doe",
      firstName: "Jane",
      lastName: "Doe",
      email: "jane@example.com",
      password: "supersecret",
    },
    organization: { name: "Bella Vista" },
    workspace: { name: "Main branch" },
  });
  expect(result).toEqual(response);
});

test("rejects when the response does not match the engine schema", async () => {
  api.post.mockResolvedValueOnce({ data: { user } });

  await expect(createAccount(input)).rejects.toThrow();
});

test("propagates request errors", async () => {
  api.post.mockRejectedValueOnce(
    new Error("Request failed with status code 422")
  );

  await expect(createAccount(input)).rejects.toThrow("422");
});
