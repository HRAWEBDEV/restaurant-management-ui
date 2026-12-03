import { z } from "zod";

/**
 * The invite form. The email is the engine's `POST /organization/invitations`
 * body (`sendInviteSchema.pick({ invitedUserEmail: true })`) — the
 * organization comes from the `x-organization-id` header and the inviter from
 * the session, so neither is a form field.
 */
const inviteUserFormSchema = z.object({
  email: z.email().max(255),
});

type InviteUserFormMessages = {
  emailRequired: string;
  emailInvalid: string;
  emailTooLong: string;
};

function createInviteUserFormSchema(messages: InviteUserFormMessages) {
  return z.object({
    email: z
      .string()
      .min(1, messages.emailRequired)
      .max(255, messages.emailTooLong)
      .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
        message: messages.emailInvalid,
      }),
  });
}

type InviteUserFormValues = z.infer<typeof inviteUserFormSchema>;

export { createInviteUserFormSchema, inviteUserFormSchema };
export type { InviteUserFormMessages, InviteUserFormValues };
