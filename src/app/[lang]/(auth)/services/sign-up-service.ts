import { isAxiosError } from "axios";
import { z } from "zod";

import { api } from "@/utils/axios";

import { signUpFormSchema } from "../schemas/sign-up-schema";
import type { SignUpFormValues } from "../schemas/sign-up-schema";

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

const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  logo: z.string().nullable(),
  description: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const workspaceSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createAccountResponseSchema = z.object({
  user: userSchema,
  organization: organizationSchema,
  workspace: workspaceSchema,
});

type SignUpUser = z.infer<typeof userSchema>;
type SignUpOrganization = z.infer<typeof organizationSchema>;
type SignUpWorkspace = z.infer<typeof workspaceSchema>;
type CreateAccountResponse = z.infer<typeof createAccountResponseSchema>;

const CREATE_ACCOUNT_PATH = "/v1/auth/account";

type SignUpErrorStatus = 400 | 422;

function getSignUpErrorStatus(error: unknown): SignUpErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 400 || status === 422) return status;

  return null;
}

/**
 * Maps the collected form values onto the engine's `POST /auth/account`
 * contract. `name` is derived from the first and last name, empty optional
 * fields are omitted, and the workspace is only sent when it has a name.
 */
function toCreateAccountBody(values: SignUpFormValues) {
  return {
    user: {
      name: `${values.firstName} ${values.lastName}`.trim(),
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      password: values.password,
      ...(values.username ? { username: values.username } : {}),
    },
    organization: {
      name: values.organizationName,
      ...(values.organizationDescription
        ? { description: values.organizationDescription }
        : {}),
    },
    ...(values.workspaceName
      ? {
          workspace: {
            name: values.workspaceName,
            ...(values.workspaceDescription
              ? { description: values.workspaceDescription }
              : {}),
          },
        }
      : {}),
  };
}

async function createAccount(
  input: SignUpFormValues
): Promise<CreateAccountResponse> {
  const values = signUpFormSchema.parse(input);

  const { data } = await api.post(
    CREATE_ACCOUNT_PATH,
    toCreateAccountBody(values)
  );

  return createAccountResponseSchema.parse(data);
}

export {
  CREATE_ACCOUNT_PATH,
  createAccount,
  getSignUpErrorStatus,
  toCreateAccountBody,
};
export type {
  CreateAccountResponse,
  SignUpErrorStatus,
  SignUpOrganization,
  SignUpUser,
  SignUpWorkspace,
};
