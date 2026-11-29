import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { post: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import { SIGN_IN_EMAIL_PATH, signInWithEmail } from "../sign-in-service";

const user = {
  id: "user-1",
  name: "Jane Doe",
  email: "jane@example.com",
  emailVerified: true,
  image: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  username: null,
  displayUsername: null,
  firstName: "Jane",
  lastName: "Doe",
};

const response = {
  redirect: false,
  token: "token-1",
  url: undefined,
  user,
};

const input = {
  email: "jane@example.com",
  password: "supersecret",
  rememberMe: true,
};

test("posts to the engine sign-in endpoint and returns the parsed response", async () => {
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await signInWithEmail(input);

  expect(api.post).toHaveBeenCalledWith(SIGN_IN_EMAIL_PATH, input);
  expect(result).toEqual({
    redirect: false,
    token: "token-1",
    url: undefined,
    user,
  });
});

test("rejects when the response does not match the engine schema", async () => {
  api.post.mockResolvedValueOnce({ data: { token: "token-1" } });

  await expect(signInWithEmail(input)).rejects.toThrow();
});

test("propagates request errors", async () => {
  api.post.mockRejectedValueOnce(new Error("Request failed with status code 401"));

  await expect(signInWithEmail(input)).rejects.toThrow("401");
});
