import { expect, test } from "vitest";

import {
  catalogStationSchema,
  createStationFormSchema,
} from "../catalog-station-schema";

const messages = {
  nameRequired: "نام ایستگاه الزامی است.",
  nameTooLong: "نام ایستگاه حداکثر ۱۰۰ نویسه است.",
};

const station = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "آشپزخانه گرم",
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

test("accepts a full engine station payload", () => {
  expect(catalogStationSchema.safeParse(station).success).toBe(true);
});

test("rejects a station with a negative position", () => {
  const result = catalogStationSchema.safeParse({
    ...station,
    position: -1,
  });

  expect(result.success).toBe(false);
});

test("rejects a station with a fractional position", () => {
  const result = catalogStationSchema.safeParse({
    ...station,
    position: 1.5,
  });

  expect(result.success).toBe(false);
});

test("accepts a valid station form payload", () => {
  expect(
    createStationFormSchema(messages).safeParse({
      name: "گریل",
    }).success,
  ).toBe(true);
});

test("rejects a missing name with a localized message", () => {
  const result = createStationFormSchema(messages).safeParse({
    name: "",
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameRequired);
});

test("rejects a name longer than the engine allows with a localized message", () => {
  const result = createStationFormSchema(messages).safeParse({
    name: "ا".repeat(101),
  });

  expect(result.success).toBe(false);
  expect(result.error?.issues[0].message).toBe(messages.nameTooLong);
});
