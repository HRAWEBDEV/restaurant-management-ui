import { isAxiosError } from "axios";
import { z } from "zod";

import { userSchema } from "@/app/[lang]/(panel)/user/services/user-service";
import { api } from "@/utils/axios";

import { signInFormSchema } from "../schemas/sign-in-schema";
import type { SignInFormValues } from "../schemas/sign-in-schema";

const signInWithEmailResponseSchema = z.object({
  redirect: z.boolean(),
  token: z.string(),
  url: z.string().optional(),
  user: userSchema,
});

type SignInUser = z.infer<typeof userSchema>;
type SignInWithEmailResponse = z.infer<typeof signInWithEmailResponseSchema>;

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
  SignInEmailErrorStatus,
  SignInWithEmailResponse,
  SignInUser,
};
