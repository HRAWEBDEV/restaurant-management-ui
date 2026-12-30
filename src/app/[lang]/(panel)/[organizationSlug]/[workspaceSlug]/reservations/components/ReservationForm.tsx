"use client";

import * as React from "react";
import { format, parseISO } from "date-fns";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { CalendarIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as ReservationsDictionary } from "@/internalization/dictionaries/reservations/dictionary";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import { cn } from "@/lib/utils";
import { useDateFns } from "@/hooks/use-date-fns";
import { useCalendarProps } from "@/hooks/use-calendar-props";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { formatTemplate } from "@/lib/format-template";

import { createReservationFormSchema } from "../schemas/reservation-schema";
import type {
  CreateReservationBody,
  Reservation,
  ReservationFormValues,
} from "../schemas/reservation-schema";
import {
  RESERVATIONS_PATH,
  createReservation,
  getCreateReservationErrorStatus,
  getUpdateReservationErrorStatus,
  updateReservation,
} from "../services/reservation-service";

type ReservationFormProps = {
  /** The reservation to edit, or `null` to create a new one. */
  reservation: Reservation | null;
  /** The workspace's active tables, offered for pre-assignment. */
  tables: FloorTable[];
  dictionary: ReservationsDictionary;
  onSuccess?: () => void;
  /**
   * Rendered at the inline start of the footer, before the submit button —
   * the host dialog's secondary affordance (e.g. the history button).
   */
  footerLeading?: React.ReactNode;
  /**
   * When hosted in the create/edit dialog the form fills the dialog height:
   * the fields scroll and the submit button stays pinned in a sticky footer.
   */
} & React.ComponentProps<"form">;

/**
 * Jalali-aware single-date picker bound to a `YYYY-MM-DD` string value.
 * The stored value is a Gregorian ISO date; it is rendered (and picked)
 * through the locale's calendar. (The same private field lives in the menu
 * availability form — the pop-over + calendar wiring is feature-local.)
 */
function DateField({
  id,
  label,
  placeholder,
  clearLabel,
  value,
  onChange,
  disabled,
  error,
}: {
  id: string;
  label: string;
  placeholder: string;
  clearLabel: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  error?: { message?: string };
}) {
  const calendarProps = useCalendarProps();
  const dateFns = useDateFns();

  const selected = React.useMemo(
    () => (value ? new Date(`${value}T00:00:00`) : undefined),
    [value],
  );

  return (
    <Field data-invalid={error ? "" : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              type="button"
              id={id}
              variant="outline"
              aria-label={label}
              aria-invalid={Boolean(error)}
              disabled={disabled}
              className={cn(
                "w-full justify-start font-normal",
                !value && "text-muted-foreground",
              )}
            />
          }
        >
          <CalendarIcon />
          {value
            ? dateFns.format(dateFns.parseISO(`${value}T00:00:00`), "d MMMM yyyy", {
                locale: dateFns.locale,
              })
            : placeholder}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            {...calendarProps}
            captionLayout="dropdown"
            selected={selected}
            onSelect={(date) => {
              if (date) {
                // The engine stores a Gregorian calendar date; format the
                // underlying local date as ISO. (Plain date-fns is used for
                // the ISO value — the jalali formatters would emit jalali
                // years.)
                onChange(format(date, "yyyy-MM-dd"));
              }
            }}
          />
        </PopoverContent>
      </Popover>
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={() => onChange("")}
        >
          <XIcon />
          {clearLabel}
        </Button>
      ) : null}
      {error ? <FieldError errors={[error]} /> : null}
    </Field>
  );
}

function toFormValues(
  reservation: Reservation | null
): ReservationFormValues {
  if (!reservation) {
    return {
      guestName: "",
      guestPhone: "",
      partySize: "",
      date: "",
      time: "",
      tableId: "",
      notes: "",
    };
  }

  // Plain date-fns for the ISO extraction — the jalali formatters would
  // emit jalali years/labels into values the engine reads as ISO.
  const scheduled = parseISO(reservation.scheduledFor);

  return {
    guestName: reservation.guestName,
    guestPhone: reservation.guestPhone ?? "",
    partySize: String(reservation.partySize),
    date: format(scheduled, "yyyy-MM-dd"),
    time: format(scheduled, "HH:mm"),
    tableId: reservation.tableId ?? "",
    notes: reservation.notes ?? "",
  };
}

/** Empty optional fields are sent as `null`; the schedule becomes ISO. */
function toBody(values: ReservationFormValues): CreateReservationBody {
  return {
    guestName: values.guestName,
    guestPhone: values.guestPhone === "" ? null : values.guestPhone,
    partySize: Number(values.partySize),
    scheduledFor: new Date(`${values.date}T${values.time}:00`).toISOString(),
    tableId: values.tableId ? values.tableId : null,
    notes: values.notes === "" ? null : values.notes,
  };
}

function ReservationForm({
  reservation,
  tables,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: ReservationFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = reservation === null;
  const formDictionary = dictionary.form;
  const toasts = dictionary.toasts;

  const schema = React.useMemo(
    () => createReservationFormSchema(formDictionary.messages),
    [formDictionary],
  );

  const form = useForm<ReservationFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(reservation),
    resetOptions: { keepDirtyValues: true },
  });

  const mutation = useMutation({
    mutationFn: (values: ReservationFormValues) =>
      isCreateMode
        ? createReservation(toBody(values))
        : updateReservation(reservation.id, toBody(values)),
    onSuccess: (data) => {
      if (!data.reservation) {
        queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });
        toast.error(toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });

      toast.success(
        isCreateMode ? toasts.created : toasts.updated
      );
      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateReservationErrorStatus(error)
        : getUpdateReservationErrorStatus(error);

      if (status === 400) {
        toast.error(toasts.errors.invalid);

        return;
      }

      if (status === 403) {
        toast.error(toasts.errors.forbidden);

        return;
      }

      if (status === 404) {
        toast.error(toasts.errors.notFound);

        return;
      }

      if (status === 409) {
        toast.error(toasts.errors.conflict);

        return;
      }

      toast.error(toasts.errors.generic);
    },
  });

  const isGuestNameInvalid = form.formState.errors.guestName !== undefined;
  const isGuestPhoneInvalid = form.formState.errors.guestPhone !== undefined;
  const isPartySizeInvalid = form.formState.errors.partySize !== undefined;
  const isTimeInvalid = form.formState.errors.time !== undefined;
  const isNotesInvalid = form.formState.errors.notes !== undefined;
  // The confirm button stays disabled until the form data actually differs
  // from the initially rendered values (RHF `isDirty`).
  const isDirty = form.formState.isDirty;

  const tableItems = React.useMemo(() => {
    // The select primarily offers active tables; a reservation's stored
    // table is always appended when archived, so the trigger can render
    // its name.
    const options = tables.filter((table) => table.isActive);

    if (
      reservation?.tableId &&
      !options.some((table) => table.id === reservation.tableId)
    ) {
      const stored = tables.find((table) => table.id === reservation.tableId);

      if (stored) options.push(stored);
    }

    return options.map((table) => ({
      value: table.id,
      label: `${table.name} · ${formatTemplate(formDictionary.table.capacity, {
        capacity: String(table.seatCount),
      })}`,
    }));
  }, [tables, reservation, formDictionary]);

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-0 overflow-hidden",
        className,
      )}
      {...props}
    >
      <FieldGroup className="min-h-0 flex-1 gap-4 overflow-x-hidden overflow-y-auto p-6">
        <Field data-invalid={isGuestNameInvalid ? "" : undefined}>
          <FieldLabel htmlFor="reservation-guest-name">
            {formDictionary.guestName.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="guestName"
            render={({ field }) => (
              <Input
                id="reservation-guest-name"
                placeholder={formDictionary.guestName.placeholder}
                aria-invalid={isGuestNameInvalid}
                disabled={mutation.isPending}
                {...field}
              />
            )}
          />
          {isGuestNameInvalid ? (
            <FieldError errors={[form.formState.errors.guestName]} />
          ) : null}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={isGuestPhoneInvalid ? "" : undefined}>
            <FieldLabel htmlFor="reservation-guest-phone">
              {formDictionary.guestPhone.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="guestPhone"
              render={({ field }) => (
                <Input
                  id="reservation-guest-phone"
                  type="tel"
                  dir="ltr"
                  placeholder={formDictionary.guestPhone.placeholder}
                  aria-invalid={isGuestPhoneInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isGuestPhoneInvalid ? (
              <FieldError errors={[form.formState.errors.guestPhone]} />
            ) : null}
          </Field>
          <Field data-invalid={isPartySizeInvalid ? "" : undefined}>
            <FieldLabel htmlFor="reservation-party-size">
              {formDictionary.partySize.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="partySize"
              render={({ field }) => (
                <Input
                  id="reservation-party-size"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder={formDictionary.partySize.placeholder}
                  aria-invalid={isPartySizeInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isPartySizeInvalid ? (
              <FieldError errors={[form.formState.errors.partySize]} />
            ) : null}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="date"
            render={({ field }) => (
              <DateField
                id="reservation-date"
                label={formDictionary.scheduledDate.label}
                placeholder={formDictionary.scheduledDate.placeholder}
                clearLabel={formDictionary.scheduledDate.clear}
                value={field.value}
                onChange={field.onChange}
                disabled={mutation.isPending}
                error={form.formState.errors.date}
              />
            )}
          />
          <Field data-invalid={isTimeInvalid ? "" : undefined}>
            <FieldLabel htmlFor="reservation-time">
              {formDictionary.scheduledTime.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="time"
              render={({ field }) => (
                <Input
                  id="reservation-time"
                  type="time"
                  className="[&::-webkit-calendar-picker-indicator]:hidden"
                  placeholder={formDictionary.scheduledTime.placeholder}
                  aria-invalid={isTimeInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isTimeInvalid ? (
              <FieldError errors={[form.formState.errors.time]} />
            ) : null}
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="reservation-table">
            {formDictionary.table.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="tableId"
            render={({ field }) => (
              <Select
                items={tableItems}
                value={field.value}
                onValueChange={(value) => field.onChange(value ?? "")}
                disabled={mutation.isPending}
              >
                <SelectTrigger
                  id="reservation-table"
                  aria-label={formDictionary.table.label}
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">{formDictionary.table.none}</SelectItem>
                  {tableItems.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        <Field data-invalid={isNotesInvalid ? "" : undefined}>
          <FieldLabel htmlFor="reservation-notes">
            {formDictionary.notes.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="notes"
            render={({ field }) => (
              <Textarea
                id="reservation-notes"
                placeholder={formDictionary.notes.placeholder}
                aria-invalid={isNotesInvalid}
                disabled={mutation.isPending}
                {...field}
              />
            )}
          />
          {isNotesInvalid ? (
            <FieldError errors={[form.formState.errors.notes]} />
          ) : null}
        </Field>
      </FieldGroup>
      <DialogFooter className="shrink-0 border-t p-2">
        {footerLeading ? <div className="me-auto">{footerLeading}</div> : null}
        <Button
          type="submit"
          className="sm:min-w-32"
          disabled={mutation.isPending || !isDirty}
        >
          {mutation.isPending ? <Spinner /> : null}
          {isCreateMode
            ? formDictionary.submitLabel.create
            : formDictionary.submitLabel.edit}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type { ReservationFormProps };
export { ReservationForm };
