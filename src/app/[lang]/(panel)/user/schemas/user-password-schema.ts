import { z } from "zod";

/**
 * The change password form. `currentPassword` and `newPassword` mirror the
 * engine's `changePasswordSchema` (auth-schema.ts): the current password is
 * required and the new one is 8-128 characters. `confirmPassword` is a
 * client-only safety net and never leaves the form, and
 * `revokeOtherSessions` is passed through to the engine as-is.
 */
const userPasswordFormSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
  confirmPassword: z.string().min(1),
  revokeOtherSessions: z.boolean(),
});

type UserPasswordFormMessages = {
  currentPasswordRequired: string;
  newPasswordRequired: string;
  newPasswordMin: string;
  newPasswordMax: string;
  confirmRequired: string;
  confirmMismatch: string;
};

function createUserPasswordFormSchema(messages: UserPasswordFormMessages) {
  return z
    .object({
      currentPassword: z
        .string()
        .min(1, messages.currentPasswordRequired),
      newPassword: z
        .string()
        .min(1, messages.newPasswordRequired)
        .min(8, messages.newPasswordMin)
        .max(128, messages.newPasswordMax),
      confirmPassword: z.string().min(1, messages.confirmRequired),
      revokeOtherSessions: z.boolean(),
    })
    .refine(
      (values) => values.newPassword === values.confirmPassword,
      {
        path: ["confirmPassword"],
        message: messages.confirmMismatch,
      },
    );
}

type UserPasswordFormValues = z.infer<typeof userPasswordFormSchema>;

export { createUserPasswordFormSchema, userPasswordFormSchema };
export type { UserPasswordFormMessages, UserPasswordFormValues };
