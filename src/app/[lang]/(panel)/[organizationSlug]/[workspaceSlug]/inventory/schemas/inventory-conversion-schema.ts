import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's explicit directional unit conversion. 1 `fromUnit` =
 * `factor` `toUnit`; the inverse is never assumed — both directions must be
 * declared when both are needed. Units are workspace-config (audit rows
 * only, no events) and the create/delete permission rides
 * `inventory:ingredient:update`.
 */
const inventoryConversionSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  fromUnit: z.string(),
  toUnit: z.string(),
  factor: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createConversionBodySchema = z.object({
  fromUnit: z.string().min(1).max(50),
  toUnit: z.string().min(1).max(50),
  factor: z.number().gt(0),
});

/**
 * The bodyless system-seed response: the curated families (weight → gram,
 * volume → ml, grouping → each) added idempotently — already-declared pairs
 * are skipped, so a customized factor survives re-running.
 */
const systemConversionsResponseSchema = z.object({
  system: z
    .object({
      added: z.number().int().min(0),
      skipped: z.number().int().min(0),
      total: z.number().int().min(0),
    })
    .nullable(),
});

/**
 * The conversion form. Conversions are declare-once rows — there is no
 * update route, so the form only ever creates; editing means delete and
 * re-declare (the list's row menu carries delete only). The factor stays a
 * decimal string in the form values and is converted to a number when the
 * body is built.
 */
type ConversionFormValues = {
  fromUnit: string;
  toUnit: string;
  factor: string;
};

type ConversionFormMessages = {
  fromUnitRequired: string;
  fromUnitTooLong: string;
  toUnitRequired: string;
  toUnitTooLong: string;
  factorRequired: string;
  factorPositive: string;
};

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults.
 */
function createConversionFormSchema(messages: ConversionFormMessages) {
  return z.object({
    fromUnit: z
      .string()
      .min(1, messages.fromUnitRequired)
      .max(50, messages.fromUnitTooLong),
    toUnit: z
      .string()
      .min(1, messages.toUnitRequired)
      .max(50, messages.toUnitTooLong),
    factor: z
      .string()
      .min(1, messages.factorRequired)
      .refine(
        (value) => /^\d*\.?\d+$/.test(value.trim()) && Number(value) > 0,
        { message: messages.factorPositive },
      ),
  });
}

type InventoryConversion =
  ApiJsonResponse<"getConversions">["conversions"][number];
type CreateConversionBody = ApiRequestBody<"createConversion">;

export {
  createConversionBodySchema,
  createConversionFormSchema,
  inventoryConversionSchema,
  systemConversionsResponseSchema,
};
export type {
  ConversionFormMessages,
  ConversionFormValues,
  CreateConversionBody,
  InventoryConversion,
};
