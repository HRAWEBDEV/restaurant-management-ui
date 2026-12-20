import { expect, test } from "vitest";

import {
  catalogCategorySchema,
  createCategoryFormSchema,
} from "../catalog-category-schema";

const messages = {
  nameRequired: "نام دسته‌بندی الزامی است.",
  nameTooLong: "نام دسته‌بندی حداکثر ۱۰۰ نویسه است.",
};

const category = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "پیش‌غذا",
  description: null,
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

test("accepts a full engine category payload", () => {
  expect(catalogCategorySchema.safeParse(category).success).toBe(true);
});

test("rejects a category with a negative position", () => {
  const result = catalogCategorySchema.safeParse({
    ...category,
    position: -1,
  });

  expect(result.success).toBe(false);
});

test("accepts a valid category form payload", () => {
  expect(
    createCategoryFormSchema(messages).safeParse({
      name: "پیش‌غذا",
      description: "",
    }).success,
  ).toBe(true);
});

test("rejects a missing name with a localized message", () => {
  const result = createCategoryFormSchema(messages).safeParse({
    name: "",
    description: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameRequired);
});

test("rejects a name longer than the engine allows with a localized message", () => {
  const result = createCategoryFormSchema(messages).safeParse({
    name: "ا".repeat(101),
    description: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameTooLong);
});
