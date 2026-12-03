import { expect, test } from "vitest";

import {
  createOrganizationInfoFormSchema,
  organizationInfoFormSchema,
} from "../organization-info-schema";

const messages = {
  nameRequired: "Enter the organization name",
  nameTooLong: "The organization name is too long",
};

const validValues = {
  name: "رستوران مهر",
  description: "یک رستوران خانوادگی",
};

test("accepts a valid organization info payload", () => {
  expect(organizationInfoFormSchema.safeParse(validValues).success).toBe(true);
  expect(
    createOrganizationInfoFormSchema(messages).safeParse(validValues).success,
  ).toBe(true);
});

test("accepts an empty description", () => {
  const result = organizationInfoFormSchema.safeParse({
    ...validValues,
    description: "",
  });

  expect(result.success).toBe(true);
});

test("rejects a missing name with a localized message", () => {
  const result = createOrganizationInfoFormSchema(messages).safeParse({
    ...validValues,
    name: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameRequired);
});

test("rejects a name longer than the engine allows with a localized message", () => {
  const result = createOrganizationInfoFormSchema(messages).safeParse({
    ...validValues,
    name: "ا".repeat(101),
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameTooLong);
});
