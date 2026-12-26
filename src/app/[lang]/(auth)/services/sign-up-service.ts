import { isAxiosError } from "axios";
import { z } from "zod";

import { organizationSchema } from "@/app/[lang]/(panel)/organizations/services/organization-service";
import { userSchema } from "@/app/[lang]/(panel)/user/services/user-service";
import { workspaceSchema } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

import { signUpFormSchema } from "../schemas/sign-up-schema";
import type { SignUpFormValues } from "../schemas/sign-up-schema";

const createAccountResponseSchema = z.object({
  user: userSchema,
  organization: organizationSchema,
  workspace: workspaceSchema,
});

type CreateAccountResponse = ApiJsonResponse<"createAccountWithOrganization", 201>;
type SignUpUser = CreateAccountResponse["user"];
type SignUpOrganization = CreateAccountResponse["organization"];
type SignUpWorkspace = CreateAccountResponse["workspace"];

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
            ...(values.workspaceCurrency
              ? { currency: values.workspaceCurrency }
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
  createAccountResponseSchema,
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
