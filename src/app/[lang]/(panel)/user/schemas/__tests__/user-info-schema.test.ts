import { expect, test } from "vitest";

import { createUserInfoFormSchema, userInfoFormSchema } from "../user-info-schema";

const messages = {
  nameRequired: "Enter a display name",
  firstNameRequired: "Enter your first name",
  lastNameRequired: "Enter your last name",
  usernameInvalid: "Enter a valid username",
};

const validValues = {
  name: "Jane Doe",
  firstName: "Jane",
  lastName: "Doe",
  username: "jane.doe",
};

test("accepts a valid user info payload", () => {
  expect(userInfoFormSchema.safeParse(validValues).success).toBe(true);
  expect(createUserInfoFormSchema(messages).safeParse(validValues).success).toBe(
    true
  );
});

test("accepts an empty optional username", () => {
  const result = userInfoFormSchema.safeParse({ ...validValues, username: "" });

  expect(result.success).toBe(true);
});

test("rejects a username outside the engine's rules with a localized message", () => {
  const result = createUserInfoFormSchema(messages).safeParse({
    ...validValues,
    username: "no",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.usernameInvalid);
});

test("rejects a missing display name with a localized message", () => {
  const result = createUserInfoFormSchema(messages).safeParse({
    ...validValues,
    name: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameRequired);
});

test("rejects a missing first name with a localized message", () => {
  const result = createUserInfoFormSchema(messages).safeParse({
    ...validValues,
    firstName: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.firstNameRequired);
});

test("rejects a missing last name with a localized message", () => {
  const result = createUserInfoFormSchema(messages).safeParse({
    ...validValues,
    lastName: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.lastNameRequired);
});
