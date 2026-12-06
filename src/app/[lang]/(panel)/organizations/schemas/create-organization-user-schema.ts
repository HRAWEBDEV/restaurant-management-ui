import { z } from "zod";

/**
 * The direct-create-user form. Mirrors the engine's `POST /organization/users`
 * body fields collected from the form: `name` is composed server-side from
 * first/last name before submit, the organization comes from the
 * `x-organization-id` header, and the optional workspace is decided by the
 * join-workspace switch, so none of them are form fields.
 */
const organizationUserFormSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_.]+$/)
    .or(z.literal("")),
  email: z.email(),
  password: z.string().min(8).max(128),
});

type OrganizationUserFormMessages = {
  firstNameRequired: string;
  lastNameRequired: string;
  usernameInvalid: string;
  emailRequired: string;
  emailInvalid: string;
  passwordMin: string;
  passwordMax: string;
};

function createOrganizationUserFormSchema(messages: OrganizationUserFormMessages) {
  return z.object({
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
      .regex(/^[a-zA-Z0-9_.]+$/, messages.usernameInvalid)
      .or(z.literal("")),
    email: z
      .string()
      .min(1, messages.emailRequired)
      .max(255, messages.emailInvalid)
      .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
        message: messages.emailInvalid,
      }),
    password: z
      .string()
      .min(8, messages.passwordMin)
      .max(128, messages.passwordMax),
  });
}

type OrganizationUserFormValues = z.infer<typeof organizationUserFormSchema>;

export { createOrganizationUserFormSchema, organizationUserFormSchema };
export type { OrganizationUserFormMessages, OrganizationUserFormValues };
