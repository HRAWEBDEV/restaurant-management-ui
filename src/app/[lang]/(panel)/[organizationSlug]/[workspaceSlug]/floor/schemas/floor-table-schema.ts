import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/** The table state machine as the engine defines it. */
const FLOOR_TABLE_STATES = [
  "free",
  "seated",
  "ordered",
  "bill_requested",
  "dirty",
] as const;

/**
 * Mirrors the engine's floor table entity. The shape is the generated
 * OpenAPI response of the table operations; the zod schema stays as the
 * runtime validation layer for the services in this feature.
 */
const floorTableSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  sectionId: z.uuid().nullable(),
  name: z.string(),
  seatCount: z.number().int(),
  state: z.enum(FLOOR_TABLE_STATES),
  posX: z.number().int().nullable(),
  posY: z.number().int().nullable(),
  mergedIntoId: z.uuid().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createTableBodySchema = z.object({
  name: z.string().min(1).max(50),
  seatCount: z.number().int().min(1),
  sectionId: z.uuid().nullable().optional(),
  posX: z.number().int().nullable().optional(),
  posY: z.number().int().nullable().optional(),
});

const updateTableBodySchema = z.object({
  name: z.string().min(1).max(50).optional(),
  seatCount: z.number().int().min(1).optional(),
  sectionId: z.uuid().nullable().optional(),
  posX: z.number().int().nullable().optional(),
  posY: z.number().int().nullable().optional(),
});

type TableFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  seatCountRequired: string;
  seatCountInvalid: string;
};

const tableFormSchema = z.object({
  name: z.string(),
  seatCount: z.string(),
  sectionId: z.string(),
});

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults. The seat count stays a
 * string in form values (number inputs edit strings) and is converted to an
 * integer body field in the form's `toBody`. An empty section means
 * "unassigned" and is sent as `null`.
 */
function createTableFormSchema(messages: TableFormMessages) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(50, messages.nameTooLong),
    seatCount: z
      .string()
      .min(1, messages.seatCountRequired)
      .refine(
        (value) => /^\d+$/.test(value) && Number(value) >= 1,
        messages.seatCountInvalid
      ),
    sectionId: z.string(),
  });
}

type FloorTable = ApiJsonResponse<"getTables">["tables"][number];
type CreateTableBody = ApiRequestBody<"createTable">;
type UpdateTableBody = ApiRequestBody<"updateTable">;
type TableFormValues = z.infer<typeof tableFormSchema>;

export { FLOOR_TABLE_STATES, createTableBodySchema, createTableFormSchema, floorTableSchema, tableFormSchema, updateTableBodySchema };
export type { CreateTableBody, FloorTable, TableFormMessages, TableFormValues, UpdateTableBody };
