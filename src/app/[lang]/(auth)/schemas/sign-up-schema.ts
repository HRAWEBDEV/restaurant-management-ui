import { z } from "zod";

/**
 * Mirrors the engine's `signUpWithEmailSchema` username field:
 * 3-30 characters, letters, numbers, dots and underscores only.
 */
const USERNAME_PATTERN = /^[a-zA-Z0-9_.]+$/;

/**
 * The full sign-up form, collected across the account and organization tabs.
 * Optional text inputs stay plain strings; an empty string means "not provided"
 * and is omitted from the API payload by the sign-up service.
 */
const signUpFormSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  username: z.string().min(3).max(30).regex(USERNAME_PATTERN).or(z.literal("")),
  email: z.email(),
  password: z.string().min(8).max(128),
  organizationName: z.string().min(1).max(100),
  organizationDescription: z.string(),
  workspaceName: z.string().max(100),
  workspaceDescription: z.string(),
});

type SignUpFormMessages = {
  firstNameRequired: string;
  lastNameRequired: string;
  usernameInvalid: string;
  emailInvalid: string;
  passwordMin: string;
  passwordMax: string;
  organizationNameRequired: string;
  workspaceNameInvalid: string;
};

function createSignUpFormSchema(messages: SignUpFormMessages) {
  return z.object({
    firstName: z.string().min(1, messages.firstNameRequired).max(100),
    lastName: z.string().min(1, messages.lastNameRequired).max(100),
    username: z
      .string()
      .min(3, messages.usernameInvalid)
      .max(30, messages.usernameInvalid)
      .regex(USERNAME_PATTERN, messages.usernameInvalid)
      .or(z.literal("")),
    email: z.email(messages.emailInvalid),
    password: z
      .string()
      .min(8, messages.passwordMin)
      .max(128, messages.passwordMax),
    organizationName: z
      .string()
      .min(1, messages.organizationNameRequired)
      .max(100),
    organizationDescription: z.string(),
    workspaceName: z.string().max(100, messages.workspaceNameInvalid),
    workspaceDescription: z.string(),
  });
}

type SignUpFormValues = z.infer<typeof signUpFormSchema>;

export { createSignUpFormSchema, signUpFormSchema };
export type { SignUpFormMessages, SignUpFormValues };
