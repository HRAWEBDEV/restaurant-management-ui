import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/** The reservation lifecycle as the engine defines it. */
const RESERVATION_STATUSES = [
  "pending",
  "confirmed",
  "seated",
  "cancelled",
  "no_show",
] as const;

/**
 * Mirrors the engine's reservation entity. The shape is the generated
 * OpenAPI response of the reservation operations; the zod schema stays as
 * the runtime validation layer for the services in this feature.
 */
const reservationSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  guestName: z.string(),
  guestPhone: z.string().nullable(),
  partySize: z.number().int(),
  scheduledFor: z.string(),
  status: z.enum(RESERVATION_STATUSES),
  tableId: z.string().nullable(),
  notes: z.string().nullable(),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createReservationBodySchema = z.object({
  guestName: z.string().min(1).max(100),
  guestPhone: z.string().min(1).max(30).nullable().optional(),
  partySize: z.number().int().min(1),
  scheduledFor: z.string(),
  tableId: z.uuid().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

const updateReservationBodySchema = z.object({
  guestName: z.string().min(1).max(100).optional(),
  guestPhone: z.string().min(1).max(30).nullable().optional(),
  partySize: z.number().int().min(1).optional(),
  scheduledFor: z.string().optional(),
  tableId: z.uuid().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  // Lifecycle transitions ride the same patch; seating itself happens only
  // through the seat endpoint (seated is not accepted here).
  status: z.enum(["confirmed", "cancelled", "no_show"]).optional(),
});

const seatReservationBodySchema = z.object({
  tableId: z.uuid(),
  // Seat-above-capacity needs the flag AND a mandatory reason (≤500).
  overrideCapacity: z.boolean().optional(),
  reason: z.string().min(1).max(500).optional(),
});

type ReservationFormMessages = {
  guestNameRequired: string;
  guestNameTooLong: string;
  guestPhoneTooLong: string;
  partySizeRequired: string;
  partySizeInvalid: string;
  dateRequired: string;
  timeRequired: string;
  timeInvalid: string;
  notesTooLong: string;
};

const reservationFormSchema = z.object({
  guestName: z.string(),
  guestPhone: z.string(),
  // Like the floor forms, counts and the schedule stay strings in the
  // inputs and are converted in the form's `toBody`.
  partySize: z.string(),
  /** Gregorian ISO date (`yyyy-MM-dd`), rendered through the locale calendar. */
  date: z.string(),
  /** Local `HH:MM` time of the reservation. */
  time: z.string(),
  /** Empty means "no pre-assigned table" and is sent as `null`. */
  tableId: z.string(),
  notes: z.string(),
});

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults.
 */
function createReservationFormSchema(messages: ReservationFormMessages) {
  return z.object({
    guestName: z
      .string()
      .min(1, messages.guestNameRequired)
      .max(100, messages.guestNameTooLong),
    guestPhone: z
      .string()
      .refine(
        (value) => value === "" || value.length <= 30,
        messages.guestPhoneTooLong
      ),
    partySize: z
      .string()
      .min(1, messages.partySizeRequired)
      .refine(
        (value) => /^\d+$/.test(value) && Number(value) > 0,
        messages.partySizeInvalid
      ),
    date: z.string().min(1, messages.dateRequired),
    time: z
      .string()
      .min(1, messages.timeRequired)
      .refine(
        (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value),
        messages.timeInvalid
      ),
    tableId: z.string(),
    notes: z
      .string()
      .refine(
        (value) => value.length <= 2000,
        messages.notesTooLong
      ),
  });
}

type SeatReservationMessages = {
  tableRequired: string;
  reasonRequired: string;
  reasonTooLong: string;
};

const seatReservationFormSchema = z.object({
  tableId: z.string(),
  override: z.boolean(),
  reason: z.string(),
});

/**
 * Seat-above-capacity form: the reason is validated against the override
 * switch, not on its own — an ordinary seating sends no reason at all.
 */
function createSeatReservationFormSchema(messages: SeatReservationMessages) {
  return z
    .object({
      tableId: z
        .string()
        .min(1, messages.tableRequired),
      override: z.boolean(),
      reason: z.string(),
    })
    .superRefine((values, ctx) => {
      if (!values.override) return;

      if (values.reason.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["reason"],
          message: messages.reasonRequired,
        });
      } else if (values.reason.length > 500) {
        ctx.addIssue({
          code: "custom",
          path: ["reason"],
          message: messages.reasonTooLong,
        });
      }
    });
}

type Reservation = ApiJsonResponse<
  "getReservations"
>["reservations"][number];
type CreateReservationBody = ApiRequestBody<"createReservation">;
type UpdateReservationBody = ApiRequestBody<"updateReservation">;
type SeatReservationBody = ApiRequestBody<"seatReservation">;
type ReservationFormValues = z.infer<typeof reservationFormSchema>;
type SeatReservationFormValues = z.infer<typeof seatReservationFormSchema>;

export {
  createReservationBodySchema,
  createReservationFormSchema,
  createSeatReservationFormSchema,
  reservationSchema,
  reservationFormSchema,
  seatReservationBodySchema,
  seatReservationFormSchema,
  updateReservationBodySchema,
};
export type {
  CreateReservationBody,
  Reservation,
  ReservationFormMessages,
  ReservationFormValues,
  SeatReservationBody,
  SeatReservationFormValues,
  SeatReservationMessages,
  UpdateReservationBody,
};
