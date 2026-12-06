import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  CHANGE_PASSWORD_PATH,
  USER_IMAGE_MAX_SIZE,
  USER_IMAGE_PATH,
  USER_INFO_PATH,
  changePassword,
  getChangePasswordErrorStatus,
  getUserInfo,
  getUpdateUserImageErrorStatus,
  getUpdateUserInfoErrorStatus,
  getUserInfoErrorStatus,
  updateUserImage,
  updateUserInfo,
} from "../user-service";

const user = {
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

const response = { user };

function createImageFile(
  options: Partial<{ type: string; size: number }> = {}
): File {
  const { type = "image/png", size = 10 } = options;

  return new File([new ArrayBuffer(size)], "avatar.png", { type });
}

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

test("gets the engine user info endpoint and returns the parsed response", async () => {
  api.get.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const result = await getUserInfo();

  expect(api.get).toHaveBeenCalledWith(USER_INFO_PATH);
  expect(result).toEqual(response);
});

test("accepts a null user in the get response", async () => {
  api.get.mockResolvedValueOnce({ data: { user: null } } as AxiosResponse);

  const result = await getUserInfo();

  expect(result).toEqual({ user: null });
});

test("rejects when the get response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { user: { id: "user-1" } } });

  await expect(getUserInfo()).rejects.toThrow();
});

test("propagates get request errors", async () => {
  api.get.mockRejectedValueOnce(new Error("Request failed with status code 401"));

  await expect(getUserInfo()).rejects.toThrow("401");
});

test("detects the get unauthorized error status", () => {
  expect(getUserInfoErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getUserInfoErrorStatus(new Error("boom"))).toBeNull();
  expect(getUserInfoErrorStatus({ response: { status: 401 } })).toBeNull();
  expect(getUserInfoErrorStatus(axiosErrorWithStatus(403))).toBeNull();
});

test("patches the engine user info endpoint and returns the parsed response", async () => {
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const input = {
    name: "Jane Doe",
    firstName: "Jane",
    lastName: "Doe",
    username: "jane.doe",
    image: null,
  };

  const result = await updateUserInfo(input);

  expect(api.patch).toHaveBeenCalledWith(USER_INFO_PATH, input);
  expect(result).toEqual(response);
});

test("sends only the provided fields when updating user info", async () => {
  api.patch.mockResolvedValueOnce({ data: response } as AxiosResponse);

  await updateUserInfo({ firstName: "Janet" });

  expect(api.patch).toHaveBeenCalledWith(USER_INFO_PATH, { firstName: "Janet" });
});

test("rejects invalid update input before sending the request", async () => {
  await expect(
    updateUserInfo({ username: "invalid username!" })
  ).rejects.toThrow();

  expect(api.patch).not.toHaveBeenCalled();
});

test("rejects when the patch response does not match the engine schema", async () => {
  api.patch.mockResolvedValueOnce({ data: { user: {} } });

  await expect(updateUserInfo({ firstName: "Jane" })).rejects.toThrow();
});

test("propagates patch request errors", async () => {
  api.patch.mockRejectedValueOnce(new Error("Request failed with status code 409"));

  await expect(updateUserInfo({ firstName: "Jane" })).rejects.toThrow("409");
});

test("detects the update user info error statuses", () => {
  expect(getUpdateUserInfoErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getUpdateUserInfoErrorStatus(axiosErrorWithStatus(409))).toBe(409);
  expect(getUpdateUserInfoErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getUpdateUserInfoErrorStatus(new Error("boom"))).toBeNull();
  expect(getUpdateUserInfoErrorStatus({ response: { status: 409 } })).toBeNull();
});

test("puts a multipart form to the engine user image endpoint", async () => {
  api.put.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const image = createImageFile();
  const result = await updateUserImage({ image });

  expect(api.put).toHaveBeenCalledTimes(1);
  expect(api.put.mock.calls[0][0]).toBe(USER_IMAGE_PATH);
  const body = api.put.mock.calls[0][1] as FormData;
  expect(body).toBeInstanceOf(FormData);
  expect(body.get("image")).toBe(image);
  expect(result).toEqual(response);
});

test("rejects unsupported image file types before sending the request", async () => {
  await expect(
    updateUserImage({ image: createImageFile({ type: "image/gif" }) })
  ).rejects.toThrow();

  expect(api.put).not.toHaveBeenCalled();
});

test("rejects image files larger than the engine limit before sending the request", async () => {
  await expect(
    updateUserImage({ image: createImageFile({ size: USER_IMAGE_MAX_SIZE + 1 }) })
  ).rejects.toThrow();

  expect(api.put).not.toHaveBeenCalled();
});

test("rejects when the put response does not match the engine schema", async () => {
  api.put.mockResolvedValueOnce({ data: { user: { id: "user-1" } } });

  await expect(updateUserImage({ image: createImageFile() })).rejects.toThrow();
});

test("propagates put request errors", async () => {
  api.put.mockRejectedValueOnce(new Error("Request failed with status code 400"));

  await expect(updateUserImage({ image: createImageFile() })).rejects.toThrow(
    "400"
  );
});

test("detects the update user image error statuses", () => {
  expect(getUpdateUserImageErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getUpdateUserImageErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getUpdateUserImageErrorStatus(new Error("boom"))).toBeNull();
  expect(getUpdateUserImageErrorStatus({ response: { status: 400 } })).toBeNull();
});

test("posts the change password body to the engine auth endpoint", async () => {
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  const input = {
    currentPassword: "old-password",
    newPassword: "new-password",
    revokeOtherSessions: true,
  };

  const result = await changePassword(input);

  expect(api.post).toHaveBeenCalledWith(CHANGE_PASSWORD_PATH, input);
  expect(result).toEqual(response);
});

test("omits an undefined revokeOtherSessions from the change password body", async () => {
  api.post.mockResolvedValueOnce({ data: response } as AxiosResponse);

  await changePassword({
    currentPassword: "old-password",
    newPassword: "new-password",
  });

  expect(api.post).toHaveBeenCalledWith(CHANGE_PASSWORD_PATH, {
    currentPassword: "old-password",
    newPassword: "new-password",
  });
});

test("rejects invalid change password input before sending the request", async () => {
  await expect(
    changePassword({ currentPassword: "", newPassword: "short" })
  ).rejects.toThrow();

  expect(api.post).not.toHaveBeenCalled();
});

test("rejects when the change password response does not match the engine schema", async () => {
  api.post.mockResolvedValueOnce({
    data: { user: { id: "user-1" } },
  });

  await expect(
    changePassword({ currentPassword: "old-password", newPassword: "new-password" })
  ).rejects.toThrow();
});

test("propagates change password request errors", async () => {
  api.post.mockRejectedValueOnce(new Error("Request failed with status code 401"));

  await expect(
    changePassword({ currentPassword: "old-password", newPassword: "new-password" })
  ).rejects.toThrow("401");
});

test("detects the change password error statuses", () => {
  expect(getChangePasswordErrorStatus(axiosErrorWithStatus(400))).toBe(400);
  expect(getChangePasswordErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getChangePasswordErrorStatus(new Error("boom"))).toBeNull();
  expect(getChangePasswordErrorStatus({ response: { status: 401 } })).toBeNull();
});
