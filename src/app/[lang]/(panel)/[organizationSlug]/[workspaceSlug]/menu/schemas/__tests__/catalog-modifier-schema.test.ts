import { expect, test } from "vitest";

import {
  catalogModifierGroupChildSchema,
  catalogModifierGroupSchema,
  catalogModifierSchema,
  createModifierFormSchema,
  createModifierGroupFormSchema,
} from "../catalog-modifier-schema";

const groupMessages = {
  nameRequired: "نام گروه الزامی است.",
  nameTooLong: "نام گروه حداکثر ۱۰۰ نویسه است.",
  minInvalid: "حداقل انتخاب باید یک عدد صحیح نامنفی باشد.",
  maxInvalid: "حداکثر انتخاب باید یک عدد صحیح نامنفی باشد.",
  minExceedsMax: "حداقل انتخاب نمی‌تواند از حداکثر آن بیشتر باشد.",
};

const modifierMessages = {
  nameRequired: "نام افزودنی الزامی است.",
  nameTooLong: "نام افزودنی حداکثر ۱۰۰ نویسه است.",
  priceInvalid: "اختلاف قیمت واردشده معتبر نیست.",
};

const group = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "سس‌ها",
  minSelects: 1,
  maxSelects: 3,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const modifier = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  modifierGroupId: group.id,
  name: "سس سویا",
  priceDelta: -150,
  position: 2,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

test("accepts a full engine modifier group payload", () => {
  expect(catalogModifierGroupSchema.safeParse(group).success).toBe(true);
  expect(
    catalogModifierGroupSchema.safeParse({
      ...group,
      maxSelects: null,
    }).success,
  ).toBe(true);
});

test("rejects a group with a negative minSelects", () => {
  const result = catalogModifierGroupSchema.safeParse({
    ...group,
    minSelects: -1,
  });

  expect(result.success).toBe(false);
});

test("accepts a modifier with a negative price delta", () => {
  expect(catalogModifierSchema.safeParse(modifier).success).toBe(true);
});

test("rejects a modifier with a non-integer price delta", () => {
  const result = catalogModifierSchema.safeParse({
    ...modifier,
    priceDelta: 1.5,
  });

  expect(result.success).toBe(false);
});

test("accepts a nesting entry pairing the edge with the child group", () => {
  const result = catalogModifierGroupChildSchema.safeParse({
    nesting: {
      id: "1f2504e0-4f89-41d3-9a0c-0305e82c3303",
      parentGroupId: group.id,
      childGroupId: "2f2504e0-4f89-41d3-9a0c-0305e82c3304",
      position: 0,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    group: { ...group, id: "2f2504e0-4f89-41d3-9a0c-0305e82c3304" },
  });

  expect(result.success).toBe(true);
});

test("accepts a valid group form payload", () => {
  expect(
    createModifierGroupFormSchema(groupMessages).safeParse({
      name: "سس‌ها",
      minSelects: "1",
      maxSelects: "3",
    }).success,
  ).toBe(true);
});

test("rejects a missing name with a localized message", () => {
  const result = createModifierGroupFormSchema(groupMessages).safeParse({
    name: "",
    minSelects: "0",
    maxSelects: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(groupMessages.nameRequired);
});

test("rejects a name longer than the engine allows with a localized message", () => {
  const result = createModifierGroupFormSchema(groupMessages).safeParse({
    name: "ا".repeat(101),
    minSelects: "0",
    maxSelects: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(groupMessages.nameTooLong);
});

test("rejects non-integer selection counts with localized messages", () => {
  const schema = createModifierGroupFormSchema(groupMessages);

  const minResult = schema.safeParse({
    name: "سس‌ها",
    minSelects: "-1",
    maxSelects: "",
  });
  expect(minResult.success).toBe(false);
  expect(minResult.error?.issues[0].message).toBe(groupMessages.minInvalid);

  const maxResult = schema.safeParse({
    name: "سس‌ها",
    minSelects: "0",
    maxSelects: "2.5",
  });
  expect(maxResult.success).toBe(false);
  expect(maxResult.error?.issues[0].message).toBe(groupMessages.maxInvalid);
});

test("rejects minSelects above maxSelects with a localized message", () => {
  const result = createModifierGroupFormSchema(groupMessages).safeParse({
    name: "سس‌ها",
    minSelects: "4",
    maxSelects: "3",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(groupMessages.minExceedsMax);
});

test("accepts a valid modifier form payload with a signed delta", () => {
  const schema = createModifierFormSchema(modifierMessages);

  expect(
    schema.safeParse({ name: "سس سویا", priceDelta: "2.50" }).success,
  ).toBe(true);
  expect(
    schema.safeParse({ name: "سس سویا", priceDelta: "-1" }).success,
  ).toBe(true);
});

test("rejects an invalid modifier price delta with a localized message", () => {
  const schema = createModifierFormSchema(modifierMessages);

  const emptyResult = schema.safeParse({ name: "سس سویا", priceDelta: "" });
  expect(emptyResult.success).toBe(false);
  expect(emptyResult.error?.issues[0].message).toBe(modifierMessages.priceInvalid);

  const textResult = schema.safeParse({ name: "سس سویا", priceDelta: "abc" });
  expect(textResult.success).toBe(false);
  expect(textResult.error?.issues[0].message).toBe(modifierMessages.priceInvalid);
});
