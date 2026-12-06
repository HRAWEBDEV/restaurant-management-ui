import { expect, test } from "vitest";

import {
  createUserPasswordFormSchema,
  userPasswordFormSchema,
} from "../user-password-schema";

const messages = {
  currentPasswordRequired: "Enter your current password",
  newPasswordRequired: "Enter the new password",
  newPasswordMin: "Password must be at least 8 characters",
  newPasswordMax: "Password can be at most 128 characters",
  confirmRequired: "Enter the password confirmation",
  confirmMismatch: "Passwords do not match",
};

const validValues = {
  currentPassword: "old-password",
  newPassword: "new-password",
  confirmPassword: "new-password",
  revokeOtherSessions: true,
};

test("accepts a valid change password payload", () => {
  expect(userPasswordFormSchema.safeParse(validValues).success).toBe(true);
  expect(
    createUserPasswordFormSchema(messages).safeParse(validValues).success
  ).toBe(true);
});

test("rejects a missing current password with a localized message", () => {
  const result = createUserPasswordFormSchema(messages).safeParse({
    ...validValues,
    currentPassword: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.currentPasswordRequired);
});

test("rejects a short new password with a localized message", () => {
  const result = createUserPasswordFormSchema(messages).safeParse({
    ...validValues,
    newPassword: "short",
    confirmPassword: "short",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.newPasswordMin);
});

test("rejects a new password over 128 characters with a localized message", () => {
  const longPassword = "a".repeat(129);

  const result = createUserPasswordFormSchema(messages).safeParse({
    ...validValues,
    newPassword: longPassword,
    confirmPassword: longPassword,
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.newPasswordMax);
});

test("rejects a missing confirmation with a localized message", () => {
  const result = createUserPasswordFormSchema(messages).safeParse({
    ...validValues,
    confirmPassword: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.confirmRequired);
});

test("rejects a mismatching confirmation on the confirmPassword path", () => {
  const result = createUserPasswordFormSchema(messages).safeParse({
    ...validValues,
    confirmPassword: "other-password",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].path).toEqual(["confirmPassword"]);
  expect(result.error?.issues[0].message).toBe(messages.confirmMismatch);
});
