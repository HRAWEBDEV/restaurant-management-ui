import { isAxiosError } from "axios";
import { z } from "zod";

import { api } from "@/utils/axios";

import { signInFormSchema } from "../schemas/sign-in-schema";
import type { SignInFormValues } from "../schemas/sign-in-schema";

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

const signInWithEmailResponseSchema = z.object({
  redirect: z.boolean(),
  token: z.string(),
  url: z.string().optional(),
  user: userSchema,
});

type SignInUser = z.infer<typeof userSchema>;
type SignInWithEmailResponse = z.infer<typeof signInWithEmailResponseSchema>;
type ApiErrorPayload = {
  message: string;
  code?: string;
  description?: string;
};

const SIGN_IN_EMAIL_PATH = "/v1/auth/sign-in/email";

type SignInEmailErrorStatus = 401 | 403;

function getSignInErrorStatus(error: unknown): SignInEmailErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

async function signInWithEmail(
  input: SignInFormValues
): Promise<SignInWithEmailResponse> {
  const body = signInFormSchema.parse(input);

  const { data } = await api.post(SIGN_IN_EMAIL_PATH, body);

  return signInWithEmailResponseSchema.parse(data);
}

export { SIGN_IN_EMAIL_PATH, getSignInErrorStatus, signInWithEmail };
export type {
  ApiErrorPayload,
  SignInEmailErrorStatus,
  SignInWithEmailResponse,
  SignInUser,
};
