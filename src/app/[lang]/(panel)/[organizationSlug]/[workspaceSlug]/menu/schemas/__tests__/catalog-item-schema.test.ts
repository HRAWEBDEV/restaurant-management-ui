import { describe, expect, it } from "vitest";

import {
  attachModifierGroupBodySchema,
  availabilityWindowFormSchema,
  availabilityWindowSchema,
  createAvailabilityWindowBodySchema,
  createAvailabilityWindowFormSchema,
  createItemVariantBodySchema,
  createMenuItemBodySchema,
  createMenuItemFormSchema,
  createVariantFormSchema,
  itemImageFileSchema,
  itemModifierAttachmentEntrySchema,
  itemVariantSchema,
  listItemsQuerySchema,
  menuItemSchema,
  updateItemVariantBodySchema,
  updateMenuItemBodySchema,
  variantResponseSchema,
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

const variantMessages = {
  nameRequired: "نام واریانت الزامی است.",
  nameTooLong: "نام واریانت حداکثر ۱۰۰ نویسه است.",
  priceInvalid: "اختلاف قیمت واردشده معتبر نیست.",
};

const variant = {
  id: "c1a7e2d0-0000-4000-8000-000000000001",
  menuItemId: item.id,
  name: "اندازه بزرگ",
  priceDelta: 50000,
  isDefault: false,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("itemVariantSchema", () => {
  it("parses a full engine variant", () => {
    expect(itemVariantSchema.parse(variant)).toEqual(variant);
  });

  it("accepts a negative price delta (a discount variant)", () => {
    expect(
      itemVariantSchema.safeParse({ ...variant, priceDelta: -2000 }).success
    ).toBe(true);
  });
});

describe("variantResponseSchema", () => {
  it("accepts a nullable variant row", () => {
    expect(variantResponseSchema.parse({ variant }).variant).toEqual(variant);
    expect(variantResponseSchema.parse({ variant: null }).variant).toBeNull();
  });
});

describe("createItemVariantBodySchema", () => {
  it("accepts the minimal body and an optional default flag", () => {
    expect(
      createItemVariantBodySchema.parse({ name: "ب", priceDelta: 0 })
    ).toEqual({ name: "ب", priceDelta: 0 });
    expect(
      createItemVariantBodySchema.parse({
        name: "ب",
        priceDelta: 0,
        isDefault: true,
      })
    ).toEqual({ name: "ب", priceDelta: 0, isDefault: true });
  });

  it("rejects a fractional delta or an empty name", () => {
    expect(
      createItemVariantBodySchema.safeParse({ name: "ب", priceDelta: 1.5 })
        .success
    ).toBe(false);
    expect(
      createItemVariantBodySchema.safeParse({ name: "", priceDelta: 0 }).success
    ).toBe(false);
  });
});

describe("updateItemVariantBodySchema", () => {
  it("accepts a partial body", () => {
    expect(updateItemVariantBodySchema.parse({})).toEqual({});
    expect(
      updateItemVariantBodySchema.parse({ isDefault: false })
    ).toEqual({ isDefault: false });
  });
});

describe("createVariantFormSchema", () => {
  const schema = createVariantFormSchema(variantMessages);

  it("accepts a signed major-unit delta", () => {
    expect(
      schema.safeParse({
        name: "اندازه بزرگ",
        priceDelta: "-12.50",
        isDefault: false,
      }).success
    ).toBe(true);
  });

  it("reports the localized messages for a missing name and invalid delta", () => {
    const result = schema.safeParse({
      name: "",
      priceDelta: "12.5abc",
      isDefault: false,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ message: variantMessages.nameRequired }),
          expect.objectContaining({ message: variantMessages.priceInvalid }),
        ])
      );
    }
  });

  it("rejects a name over 100 characters with the localized message", () => {
    const result = schema.safeParse({
      name: "ا".repeat(101),
      priceDelta: "0",
      isDefault: false,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) => issue.message === variantMessages.nameTooLong
        )
      ).toBe(true);
    }
  });
});

describe("attachModifierGroupBodySchema", () => {
  it("accepts a uuid group id and rejects anything else", () => {
    expect(
      attachModifierGroupBodySchema.safeParse({
        modifierGroupId: "d2b8f3e1-0000-4000-8000-000000000002",
      }).success
    ).toBe(true);
    expect(
      attachModifierGroupBodySchema.safeParse({ modifierGroupId: "nope" })
        .success
    ).toBe(false);
  });
});

describe("itemModifierAttachmentEntrySchema", () => {
  it("parses an attachment with its group row", () => {
    const entry = {
      attachment: {
        id: "f4d0b5a3-0000-4000-8000-000000000004",
        menuItemId: item.id,
        modifierGroupId: "d2b8f3e1-0000-4000-8000-000000000002",
        position: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      group: {
        id: "d2b8f3e1-0000-4000-8000-000000000002",
        workspaceId: item.workspaceId,
        name: "سس‌ها",
        minSelects: 0,
        maxSelects: null,
        isActive: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    };

    expect(itemModifierAttachmentEntrySchema.parse(entry)).toEqual(entry);
  });
});

const availabilityWindow = {
  id: "e3c9a4f2-0000-4000-8000-000000000003",
  menuItemId: item.id,
  daysOfWeek: [0, 5],
  startTime: "22:00:00",
  endTime: "02:00:00",
  effectiveFrom: "2026-03-20",
  effectiveUntil: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("availabilityWindowSchema", () => {
  it("normalizes the engine's Postgres time (HH:MM:SS) to HH:MM", () => {
    expect(availabilityWindowSchema.parse(availabilityWindow)).toEqual({
      ...availabilityWindow,
      startTime: "22:00",
      endTime: "02:00",
    });
  });

  it("accepts an already-normalized HH:MM time", () => {
    expect(
      availabilityWindowSchema.parse({
        ...availabilityWindow,
        startTime: "22:00",
        endTime: "02:00",
      })
    ).toEqual({
      ...availabilityWindow,
      startTime: "22:00",
      endTime: "02:00",
    });
  });

  it("parses a window with an overnight wrap", () => {
    const parsed = availabilityWindowSchema.parse(availabilityWindow);

    expect(parsed.startTime > parsed.endTime).toBe(true);
  });

  it("rejects a malformed time", () => {
    expect(
      availabilityWindowSchema.safeParse({ ...availabilityWindow, startTime: "24:00" })
        .success
    ).toBe(false);
  });
});

describe("createAvailabilityWindowBodySchema", () => {
  it("accepts the minimal body and optional seasonal dates", () => {
    expect(
      createAvailabilityWindowBodySchema.parse({
        daysOfWeek: [0],
        startTime: "09:00",
        endTime: "23:00",
      })
    ).toEqual({
      daysOfWeek: [0],
      startTime: "09:00",
      endTime: "23:00",
    });
    expect(
      createAvailabilityWindowBodySchema.safeParse({
        daysOfWeek: [0, 6],
        startTime: "09:00",
        endTime: "23:00",
        effectiveFrom: "2026-03-20",
        effectiveUntil: "2026-06-21",
      }).success
    ).toBe(true);
  });

  it("rejects an empty day list or a day out of range", () => {
    expect(
      createAvailabilityWindowBodySchema.safeParse({
        daysOfWeek: [],
        startTime: "09:00",
        endTime: "23:00",
      }).success
    ).toBe(false);
    expect(
      createAvailabilityWindowBodySchema.safeParse({
        daysOfWeek: [7],
        startTime: "09:00",
        endTime: "23:00",
      }).success
    ).toBe(false);
  });
});

describe("createAvailabilityWindowFormSchema", () => {
  const messages = {
    noDaySelected: "حداقل یک روز را انتخاب کنید.",
    timeInvalid: "زمان باید به شکل HH:MM باشد.",
    windowZeroLength: "شروع و پایان نمی‌توانند یکسان باشند.",
    dateInvalid: "تاریخ نامعتبر است.",
    datesReversed: "تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.",
  };

  const schema = createAvailabilityWindowFormSchema(messages);

  const baseValues = {
    days: { "0": true, "1": false, "2": false, "3": false, "4": false, "5": false, "6": false },
    startTime: "09:00",
    endTime: "23:00",
    effectiveFrom: "",
    effectiveUntil: "",
  };

  it("accepts a valid window", () => {
    expect(schema.safeParse(baseValues).success).toBe(true);
  });

  it("accepts an overnight window (end before start) and a reversed-season guard only on dates", () => {
    expect(
      schema.safeParse({ ...baseValues, startTime: "22:00", endTime: "02:00" })
        .success
    ).toBe(true);
  });

  it("reports the localized message when no day is selected", async () => {
    const result = schema.safeParse({
      ...baseValues,
      days: { "0": false, "1": false, "2": false, "3": false, "4": false, "5": false, "6": false },
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) => issue.message === messages.noDaySelected
        )
      ).toBe(true);
    }
  });

  it("reports the localized message for a malformed time", () => {
    const result = schema.safeParse({ ...baseValues, startTime: "9:00" });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(
        result.error.issues.some((issue) => issue.message === messages.timeInvalid)
      ).toBe(true);
    }
  });

  it("rejects a zero-length window with the localized message", () => {
    const result = schema.safeParse({
      ...baseValues,
      endTime: "09:00",
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) => issue.message === messages.windowZeroLength
        )
      ).toBe(true);
    }
  });

  it("rejects a malformed or reversed seasonal range with the localized messages", () => {
    const malformed = schema.safeParse({
      ...baseValues,
      effectiveFrom: "2026-3-20",
    });

    expect(malformed.success).toBe(false);

    if (!malformed.success) {
      expect(
        malformed.error.issues.some(
          (issue) => issue.message === messages.dateInvalid
        )
      ).toBe(true);
    }

    const reversed = schema.safeParse({
      ...baseValues,
      effectiveFrom: "2026-06-21",
      effectiveUntil: "2026-03-20",
    });

    expect(reversed.success).toBe(false);

    if (!reversed.success) {
      expect(
        reversed.error.issues.some(
          (issue) => issue.message === messages.datesReversed
        )
      ).toBe(true);
    }
  });
});

describe("availabilityWindowFormSchema", () => {
  it("holds the raw form values shape (validated by the factory schema)", () => {
    const values = {
      days: { "0": true, "1": false, "2": false, "3": false, "4": false, "5": false, "6": false },
      startTime: "",
      endTime: "",
      effectiveFrom: "",
      effectiveUntil: "",
    };

    expect(availabilityWindowFormSchema.parse(values)).toEqual(values);
  });
});
