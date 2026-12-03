import { expect, test } from "vitest";

import {
  createWorkspaceInfoFormSchema,
  workspaceInfoFormSchema,
} from "../workspace-info-schema";

const messages = {
  nameRequired: "Enter the workspace name",
  nameTooLong: "The workspace name is too long",
};

const validValues = {
  name: "شعبه مرکزی",
  description: "فضای کاری شعبه مرکزی",
};

test("accepts a valid workspace info payload", () => {
  expect(workspaceInfoFormSchema.safeParse(validValues).success).toBe(true);
  expect(
    createWorkspaceInfoFormSchema(messages).safeParse(validValues).success,
  ).toBe(true);
});

test("accepts an empty description", () => {
  const result = workspaceInfoFormSchema.safeParse({
    ...validValues,
    description: "",
  });

  expect(result.success).toBe(true);
});

test("rejects a missing name with a localized message", () => {
  const result = createWorkspaceInfoFormSchema(messages).safeParse({
    ...validValues,
    name: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameRequired);
});

test("rejects a name longer than the engine allows with a localized message", () => {
  const result = createWorkspaceInfoFormSchema(messages).safeParse({
    ...validValues,
    name: "ا".repeat(101),
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameTooLong);
});
