import { expect, test } from "vitest";

import { createSignUpFormSchema, signUpFormSchema } from "../sign-up-schema";

const messages = {
  firstNameRequired: "Enter your first name",
  lastNameRequired: "Enter your last name",
  usernameInvalid: "Enter a valid username",
  emailInvalid: "Enter a valid email address",
  passwordMin: "Password must be at least 8 characters",
  passwordMax: "Password must be at most 128 characters",
  organizationNameRequired: "Enter the organization name",
  workspaceNameInvalid: "Workspace name must be at most 100 characters",
  workspaceCurrencyInvalid: "Enter a valid currency code",
};

const validValues = {
  firstName: "Jane",
  lastName: "Doe",
  username: "jane.doe",
  email: "jane@example.com",
  password: "supersecret",
  organizationName: "Bella Vista",
  organizationDescription: "",
  workspaceName: "Main branch",
  workspaceDescription: "",
  workspaceCurrency: "",
};

test("accepts a valid sign-up payload", () => {
  expect(signUpFormSchema.safeParse(validValues).success).toBe(true);
  expect(createSignUpFormSchema(messages).safeParse(validValues).success).toBe(
    true
  );
});

test("accepts an empty optional username", () => {
  const result = signUpFormSchema.safeParse({ ...validValues, username: "" });

  expect(result.success).toBe(true);
});

test("accepts an ISO 4217 workspace currency code", () => {
  const result = signUpFormSchema.safeParse({
    ...validValues,
    workspaceCurrency: "EUR",
  });

  expect(result.success).toBe(true);
});

test("rejects a currency outside the engine's rules with a localized message", () => {
  const schema = createSignUpFormSchema(messages);

  const lowerCase = schema.safeParse({
    ...validValues,
    workspaceCurrency: "eur",
  });
  const tooLong = schema.safeParse({
    ...validValues,
    workspaceCurrency: "EURO",
  });

  expect(lowerCase.success).toBe(false);
  expect(lowerCase.error?.issues[0].message).toBe(
    messages.workspaceCurrencyInvalid
  );
  expect(tooLong.success).toBe(false);
  expect(tooLong.error?.issues[0].message).toBe(
    messages.workspaceCurrencyInvalid
  );
});

test("rejects a username outside the engine's rules with a localized message", () => {
  const result = createSignUpFormSchema(messages).safeParse({
    ...validValues,
    username: "no",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.usernameInvalid);
});

test("rejects a missing first name with a localized message", () => {
  const result = createSignUpFormSchema(messages).safeParse({
    ...validValues,
    firstName: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.firstNameRequired);
});

test("rejects a short password with a localized message", () => {
  const result = createSignUpFormSchema(messages).safeParse({
    ...validValues,
    password: "short",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.passwordMin);
});

test("rejects a missing organization name with a localized message", () => {
  const result = createSignUpFormSchema(messages).safeParse({
    ...validValues,
    organizationName: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(
    messages.organizationNameRequired
  );
});

test("rejects an invalid email with a localized message", () => {
  const result = createSignUpFormSchema(messages).safeParse({
    ...validValues,
    email: "not-an-email",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.emailInvalid);
});
