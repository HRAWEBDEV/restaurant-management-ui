import { z } from "zod";

/**
 * Mirrors the engine's `userUsernameSchema` (Better Auth username plugin
 * convention): 3-30 characters, letters, numbers, dots and underscores only.
 */
const USERNAME_PATTERN = /^[a-zA-Z0-9_.]+$/;

/**
 * The user info form. Fields match the engine's `PATCH /users/info` body
 * (`updateUserInfoSchema`); email is intentionally absent because it is not
 * mutable through that endpoint. An empty username means "not provided" and
 * is omitted from the API payload by the form.
 */
const userInfoFormSchema = z.object({
  name: z.string().min(1).max(100),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  username: z.string().min(3).max(30).regex(USERNAME_PATTERN).or(z.literal("")),
});

type UserInfoFormMessages = {
  nameRequired: string;
  firstNameRequired: string;
  lastNameRequired: string;
  usernameInvalid: string;
};

function createUserInfoFormSchema(messages: UserInfoFormMessages) {
  return z.object({
    name: z.string().min(1, messages.nameRequired).max(100),
    firstName: z
      .string()
      .min(1, messages.firstNameRequired)
      .max(100, messages.firstNameRequired),
    lastName: z
      .string()
      .min(1, messages.lastNameRequired)
      .max(100, messages.lastNameRequired),
    username: z
      .string()
      .min(3, messages.usernameInvalid)
      .max(30, messages.usernameInvalid)
      .regex(USERNAME_PATTERN, messages.usernameInvalid)
      .or(z.literal("")),
  });
}

type UserInfoFormValues = z.infer<typeof userInfoFormSchema>;

export { createUserInfoFormSchema, userInfoFormSchema };
export type { UserInfoFormMessages, UserInfoFormValues };
