import { isAxiosError } from "axios";
import { z } from "zod";

import type {
  ApiJsonResponse,
  ApiRequestBody,
} from "@/api-spec/api-operations";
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

type PanelUser = NonNullable<ApiJsonResponse<"getUserInfo">["user"]>;
type UserResponse = ApiJsonResponse<"getUserInfo">;
type UpdateUserInfoBody = ApiRequestBody<"updateUserInfo">;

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

/**
 * Mirrors the engine's `changePasswordSchema` (auth-schema.ts): the current
 * password is required, the new one is 8-128 characters, and revoking the
 * other sessions is optional (default is up to the engine).
 */
const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
  revokeOtherSessions: z.boolean().optional(),
});

const changePasswordResponseSchema = z.object({
  token: z.string().nullable().optional(),
  user: userSchema,
});

type ChangePasswordBody = ApiRequestBody<"changePassword">;
type ChangePasswordResponse = ApiJsonResponse<"changePassword">;

const CHANGE_PASSWORD_PATH = "/v1/auth/change-password";

/**
 * Mirrors the engine's `authSessionSchema` (auth.ts): a signed-in device
 * session addressed by its id, with the raw token never exposed and
 * `isCurrent` marking the session that belongs to the calling device.
 * The engine types the dates as `z.date()`, but over JSON they arrive as
 * ISO strings — same as the user dates above.
 */
const authSessionSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  expiresAt: z.string(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  isCurrent: z.boolean(),
});

const listSessionsResponseSchema = z.object({
  sessions: z.array(authSessionSchema),
});

type ListSessionsResponse = ApiJsonResponse<"listSessions">;
type AuthSession = ListSessionsResponse["sessions"][number];

const LIST_SESSIONS_PATH = "/v1/auth/sessions";

const revokeSessionBodySchema = z.object({
  id: z.string().min(1),
});

const revokeSessionResponseSchema = z.object({
  success: z.boolean(),
});

type RevokeSessionBody = ApiRequestBody<"revokeSession">;
type RevokeSessionResponse = ApiJsonResponse<"revokeSession">;

const REVOKE_SESSION_PATH = "/v1/auth/sessions/revoke";

type ChangePasswordErrorStatus = 400 | 401;

function getChangePasswordErrorStatus(
  error: unknown,
): ChangePasswordErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401) return status;

  return null;
}

async function changePassword(
  input: ChangePasswordBody,
): Promise<ChangePasswordResponse> {
  const body = changePasswordBodySchema.parse(input);

  const { data } = await api.post(CHANGE_PASSWORD_PATH, body);

  return changePasswordResponseSchema.parse(data);
}

type ListSessionsErrorStatus = 401;

function getListSessionsErrorStatus(
  error: unknown,
): ListSessionsErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401) return status;

  return null;
}

async function listSessions(): Promise<ListSessionsResponse> {
  const { data } = await api.get(LIST_SESSIONS_PATH);

  return listSessionsResponseSchema.parse(data);
}

type RevokeSessionErrorStatus = 400 | 401 | 404;

function getRevokeSessionErrorStatus(
  error: unknown,
): RevokeSessionErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 401 || status === 404) return status;

  return null;
}

async function revokeSession(
  input: RevokeSessionBody,
): Promise<RevokeSessionResponse> {
  const body = revokeSessionBodySchema.parse(input);

  const { data } = await api.post(REVOKE_SESSION_PATH, body);

  return revokeSessionResponseSchema.parse(data);
}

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
  CHANGE_PASSWORD_PATH,
  LIST_SESSIONS_PATH,
  REVOKE_SESSION_PATH,
  USER_IMAGE_FILE_TYPES,
  USER_IMAGE_MAX_SIZE,
  USER_IMAGE_PATH,
  USER_INFO_PATH,
  authSessionSchema,
  changePassword,
  changePasswordBodySchema,
  changePasswordResponseSchema,
  getChangePasswordErrorStatus,
  getListSessionsErrorStatus,
  getRevokeSessionErrorStatus,
  getUpdateUserImageErrorStatus,
  getUpdateUserInfoErrorStatus,
  getUserInfo,
  getUserInfoErrorStatus,
  listSessions,
  listSessionsResponseSchema,
  revokeSession,
  revokeSessionBodySchema,
  revokeSessionResponseSchema,
  updateUserImage,
  updateUserInfo,
  updateUserInfoBodySchema,
  userResponseSchema,
  userSchema,
};
export type {
  AuthSession,
  ChangePasswordBody,
  ChangePasswordErrorStatus,
  ChangePasswordResponse,
  GetUserInfoErrorStatus,
  ListSessionsErrorStatus,
  ListSessionsResponse,
  PanelUser,
  RevokeSessionBody,
  RevokeSessionErrorStatus,
  RevokeSessionResponse,
  UpdateUserImageBody,
  UpdateUserImageErrorStatus,
  UpdateUserInfoBody,
  UpdateUserInfoErrorStatus,
  UserResponse,
};
