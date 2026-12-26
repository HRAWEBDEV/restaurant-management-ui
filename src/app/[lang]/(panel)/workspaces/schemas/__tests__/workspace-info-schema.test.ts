import { expect, test } from "vitest";

import {
  createWorkspaceInfoFormSchema,
  workspaceInfoFormSchema,
} from "../workspace-info-schema";

const messages = {
  nameRequired: "Enter the workspace name",
  nameTooLong: "The workspace name is too long",
  currencyInvalid: "Enter a valid currency code",
};

const validValues = {
  name: "شعبه مرکزی",
  description: "فضای کاری شعبه مرکزی",
  currency: "",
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

test("accepts an ISO 4217 currency code", () => {
  const result = workspaceInfoFormSchema.safeParse({
    ...validValues,
    currency: "EUR",
  });

  expect(result.success).toBe(true);
});

test("rejects a currency outside the engine's rules with a localized message", () => {
  const schema = createWorkspaceInfoFormSchema(messages);

  const lowerCase = schema.safeParse({ ...validValues, currency: "eur" });
  const tooLong = schema.safeParse({ ...validValues, currency: "EURO" });

  expect(lowerCase.success).toBe(false);
  expect(lowerCase.error?.issues[0].message).toBe(messages.currencyInvalid);
  expect(tooLong.success).toBe(false);
  expect(tooLong.error?.issues[0].message).toBe(messages.currencyInvalid);
});
