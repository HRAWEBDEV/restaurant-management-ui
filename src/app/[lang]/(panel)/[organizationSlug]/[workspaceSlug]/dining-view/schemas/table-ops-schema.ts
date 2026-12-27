import { z } from "zod";

import type { ApiRequestBody } from "@/api-spec/api-operations";

import { FLOOR_TABLE_STATES } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

/**
 * Request bodies of the operational (seating / states / merging) table
 * endpoints, mirrored from the generated OpenAPI shapes; the dining-view
 * service parses every body through them before it reaches the engine.
 */
const seatTableBodySchema = z.object({
  partySize: z.number().int().min(1),
  reason: z.string().min(1).max(500).optional(),
});

const transitionTableStateBodySchema = z.object({
  to: z.enum(FLOOR_TABLE_STATES),
  reason: z.string().min(1).max(500).optional(),
});

const mergeTablesBodySchema = z.object({
  childTableIds: z.array(z.uuid()).min(1),
});

type SeatFormMessages = {
  required: string;
  invalid: string;
};

/**
 * Form schemas are built through a factory so validation messages come
 * from the dictionary, never from zod's English defaults. The party size
 * stays a string in form values (number inputs edit strings) and is
 * converted to an integer body field by the dialog's submit handler.
 */
function createSeatFormSchema(messages: SeatFormMessages) {
  return z.object({
    partySize: z
      .string()
      .min(1, messages.required)
      .refine(
        (value) => /^\d+$/.test(value) && Number(value) >= 1,
        messages.invalid
      ),
  });
}

type WalkOutFormMessages = {
  required: string;
};

/**
 * The walk-out edge (`seated -> free`) requires a reason in the engine,
 * so the form makes it mandatory.
 */
function createWalkOutFormSchema(messages: WalkOutFormMessages) {
  return z.object({
    reason: z
      .string()
      .min(1, messages.required)
      .max(500, messages.required),
  });
}

type SeatTableBody = ApiRequestBody<"seatTable">;
type TransitionTableStateBody = ApiRequestBody<"transitionTableState">;
type MergeTablesBody = ApiRequestBody<"mergeTables">;
type SeatFormValues = z.infer<ReturnType<typeof createSeatFormSchema>>;
type WalkOutFormValues = z.infer<ReturnType<typeof createWalkOutFormSchema>>;

export {
  createSeatFormSchema,
  createWalkOutFormSchema,
  mergeTablesBodySchema,
  seatTableBodySchema,
  transitionTableStateBodySchema,
};
export type {
  MergeTablesBody,
  SeatFormValues,
  SeatTableBody,
  TransitionTableStateBody,
  WalkOutFormValues,
};
