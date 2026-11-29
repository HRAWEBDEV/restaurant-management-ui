import { isAxiosError } from "axios";
import { z } from "zod";

import { api } from "@/utils/axios";

const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  username: z.string().nullable(),
  displayUsername: z.string().nullable(),
  firstName: z.string(),
  lastName: z.string(),
});

const userResponseSchema = z.object({
  user: userSchema.nullable(),
});

type PanelUser = z.infer<typeof userSchema>;
type UserResponse = z.infer<typeof userResponseSchema>;

const updateUserInfoBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_.]+$/)
    .optional(),
  image: z.string().nullable().optional(),
});

type UpdateUserInfoBody = z.infer<typeof updateUserInfoBodySchema>;

const USER_INFO_PATH = "/v1/users/info";

const USER_IMAGE_FILE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;
const USER_IMAGE_MAX_SIZE = 2 * 1024 * 1024;

const updateUserImageBodySchema = z.object({
  image: z
    .file()
    .mime([...USER_IMAGE_FILE_TYPES])
    .max(USER_IMAGE_MAX_SIZE),
});

type UpdateUserImageBody = z.infer<typeof updateUserImageBodySchema>;

const USER_IMAGE_PATH = "/v1/users/image";

type GetUserInfoErrorStatus = 401;

function getUserInfoErrorStatus(error: unknown): GetUserInfoErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401) return status;

  return null;
}

async function getUserInfo(): Promise<UserResponse> {
  const { data } = await api.get(USER_INFO_PATH);

  return userResponseSchema.parse(data);
}

type UpdateUserInfoErrorStatus = 400 | 409 | 401;

function getUpdateUserInfoErrorStatus(
  error: unknown,
): UpdateUserInfoErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 409 || status === 401) return status;

  return null;
}

async function updateUserInfo(
  input: UpdateUserInfoBody,
): Promise<UserResponse> {
  const body = updateUserInfoBodySchema.parse(input);

  const { data } = await api.patch(USER_INFO_PATH, body);

  return userResponseSchema.parse(data);
}

type UpdateUserImageErrorStatus = 400 | 401;

function getUpdateUserImageErrorStatus(
  error: unknown,
): UpdateUserImageErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401) return status;

  return null;
}

async function updateUserImage(
  input: UpdateUserImageBody,
): Promise<UserResponse> {
  const { image } = updateUserImageBodySchema.parse(input);

  const formData = new FormData();
  formData.append("image", image);

  const { data } = await api.put(USER_IMAGE_PATH, formData);

  return userResponseSchema.parse(data);
}

export {
  USER_IMAGE_FILE_TYPES,
  USER_IMAGE_MAX_SIZE,
  USER_IMAGE_PATH,
  USER_INFO_PATH,
  getUserInfo,
  getUpdateUserImageErrorStatus,
  getUpdateUserInfoErrorStatus,
  getUserInfoErrorStatus,
  updateUserImage,
  updateUserInfo,
  userResponseSchema,
  userSchema,
};
export type {
  GetUserInfoErrorStatus,
  PanelUser,
  UpdateUserImageBody,
  UpdateUserImageErrorStatus,
  UpdateUserInfoBody,
  UpdateUserInfoErrorStatus,
  UserResponse,
};
