import { describe, expect, it } from "vitest";

import {
  createMenuItemBodySchema,
  createMenuItemFormSchema,
  itemImageFileSchema,
  listItemsQuerySchema,
  menuItemSchema,
  updateMenuItemBodySchema,
} from "../catalog-item-schema";

const messages = {
  nameRequired: "نام آیتم الزامی است.",
  nameTooLong: "نام آیتم حداکثر ۱۰۰ نویسه است.",
  priceRequired: "قیمت پایه الزامی است.",
  priceInvalid: "قیمت واردشده معتبر نیست.",
};

const item = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  categoryId: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  name: "چلوکباب",
  description: null,
  image: "workspaces/x/items/y.png",
  basePrice: 125000,
  taxClassId: null,
  stationId: null,
  isActive: true,
  isSoldOut: false,
  soldOutUntil: null,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("menuItemSchema", () => {
  it("parses a full engine item", () => {
    expect(menuItemSchema.parse(item)).toEqual(item);
  });

  it("rejects an item with a missing field", () => {
    expect(
      menuItemSchema.safeParse({ ...item, basePrice: undefined }).success
    ).toBe(false);
  });
});

describe("createMenuItemBodySchema", () => {
  it("accepts the minimal body (name + basePrice)", () => {
    expect(
      createMenuItemBodySchema.parse({ name: "چلوکباب", basePrice: 125000 })
    ).toEqual({ name: "چلوکباب", basePrice: 125000 });
  });

  it("rejects an empty name or a negative price before the request", () => {
    expect(
      createMenuItemBodySchema.safeParse({ name: "", basePrice: 100 }).success
    ).toBe(false);
    expect(
      createMenuItemBodySchema.safeParse({ name: "آ", basePrice: -1 }).success
    ).toBe(false);
  });
});

describe("updateMenuItemBodySchema", () => {
  it("accepts a partial body including the active flag (restore)", () => {
    expect(updateMenuItemBodySchema.parse({ isActive: true })).toEqual({
      isActive: true,
    });
  });
});

describe("listItemsQuerySchema", () => {
  it("accepts the server filter shape", () => {
    expect(
      listItemsQuerySchema.parse({
        categoryId: item.categoryId,
        active: "true",
        q: "چلو",
        limit: 50,
        offset: 0,
      })
    ).toEqual({
      categoryId: item.categoryId,
      active: "true",
      q: "چلو",
      limit: 50,
      offset: 0,
    });
  });

  it("rejects an out-of-range limit or negative offset", () => {
    expect(listItemsQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(listItemsQuerySchema.safeParse({ offset: -1 }).success).toBe(false);
  });
});

describe("createMenuItemFormSchema", () => {
  const schema = createMenuItemFormSchema(messages, 2);

  it("accepts a decimal major-unit price", () => {
    const result = schema.safeParse({
      name: "چلوکباب",
      description: "",
      price: "1250.00",
      categoryId: "",
      taxClassId: "",
      stationId: "",
    });

    expect(result.success).toBe(true);
  });

  it("reports the localized messages for missing name and price", () => {
    const result = schema.safeParse({
      name: "",
      description: "",
      price: "",
      categoryId: "",
      taxClassId: "",
      stationId: "",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ message: messages.nameRequired }),
          expect.objectContaining({ message: messages.priceRequired }),
        ])
      );
    }
  });

  it("reports the localized message for a non-numeric price", () => {
    const result = schema.safeParse({
      name: "چلوکباب",
      description: "",
      price: "۱۲٫۵abc",
      categoryId: "",
      taxClassId: "",
      stationId: "",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) => issue.message === messages.priceInvalid
        )
      ).toBe(true);
    }
  });

  it("rejects a name over 100 characters with the localized message", () => {
    const result = schema.safeParse({
      name: "ا".repeat(101),
      description: "",
      price: "10",
      categoryId: "",
      taxClassId: "",
      stationId: "",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) => issue.message === messages.nameTooLong
        )
      ).toBe(true);
    }
  });
});

describe("itemImageFileSchema", () => {
  it("accepts a png/jpeg/webp file up to 2 MB", () => {
    const file = new File(["x"], "a.png", { type: "image/png" });

    Object.defineProperty(file, "size", { value: 2 * 1024 * 1024 });

    expect(itemImageFileSchema.safeParse(file).success).toBe(true);
  });

  it("rejects an unsupported type or an oversized file", () => {
    const gif = new File(["x"], "a.gif", { type: "image/gif" });

    expect(itemImageFileSchema.safeParse(gif).success).toBe(false);

    const big = new File(["x"], "a.png", { type: "image/png" });

    Object.defineProperty(big, "size", { value: 2 * 1024 * 1024 + 1 });

    expect(itemImageFileSchema.safeParse(big).success).toBe(false);
  });
});
