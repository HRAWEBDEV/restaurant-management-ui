"use client";

import * as React from "react";
import { format } from "date-fns";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { CalendarIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { cn } from "@/lib/utils";
import { useDateFns } from "@/hooks/use-date-fns";
import { useCalendarProps } from "@/hooks/use-calendar-props";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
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
import { Spinner } from "@/components/ui/spinner";

import { createAvailabilityWindowFormSchema } from "../schemas/catalog-item-schema";
import type {
  AvailabilityWindowFormValues,
  CreateAvailabilityWindowBody,
} from "../schemas/catalog-item-schema";
import {
  createAvailabilityWindow,
  getCreateAvailabilityWindowErrorStatus,
  getItemAvailabilityPath,
} from "../services/catalog-item-service";

type AvailabilityWindowFormProps = {
  /** The item whose windows are being edited. */
  itemId: string;
  dictionary: MenuDictionary["items"];
  onSuccess?: () => void;
} & React.ComponentProps<"form">;

const DAY_KEYS = ["0", "1", "2", "3", "4", "5", "6"] as const;

function toFormValues(): AvailabilityWindowFormValues {
  return {
    days: {
      "0": false,
      "1": false,
      "2": false,
      "3": false,
      "4": false,
      "5": false,
      "6": false,
    },
    startTime: "",
    endTime: "",
    effectiveFrom: "",
    effectiveUntil: "",
  };
}

/**
 * Jalali-aware single-date picker bound to a `YYYY-MM-DD` string value.
 * The stored value is a Gregorian ISO date; it is rendered (and picked)
 * through the locale's calendar.
 */
function DateField({
  id,
  label,
  placeholder,
  clearLabel,
  value,
  onChange,
  disabled,
  invalid,
}: {
  id: string;
  label: string;
  placeholder: string;
  clearLabel: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  invalid: boolean;
}) {
  const calendarProps = useCalendarProps();
  const dateFns = useDateFns();

  const selected = React.useMemo(
    () => (value ? new Date(`${value}T00:00:00`) : undefined),
    [value],
  );


  return (
    <Field data-invalid={invalid ? "" : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              type="button"
              id={id}
              variant="outline"
              aria-label={label}
              aria-invalid={invalid}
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
      {invalid ? <FieldError /> : null}
    </Field>
  );
}

/**
 * Create-only availability window form — windows are immutable in the
 * engine, so there is no edit mode.
 */
function AvailabilityWindowForm({
  itemId,
  dictionary,
  onSuccess,
  className,
  ...props
}: AvailabilityWindowFormProps) {
  const editor = dictionary.editor;
  const formDictionary = editor.availabilityForm;
  const availability = editor.availability;
  const queryClient = useQueryClient();

  const schema = React.useMemo(
    () => createAvailabilityWindowFormSchema(formDictionary.messages),
    [formDictionary],
  );

  const form = useForm<AvailabilityWindowFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(),
    resetOptions: { keepDirtyValues: true },
  });

  const queryKey = React.useMemo(
    () => [getItemAvailabilityPath(itemId)],
    [itemId],
  );

  const mutation = useMutation({
    mutationFn: (values: AvailabilityWindowFormValues) => {
      const body: CreateAvailabilityWindowBody = {
        daysOfWeek: DAY_KEYS.filter((key) => values.days[key]).map(Number),
        startTime: values.startTime,
        endTime: values.endTime,
        effectiveFrom: values.effectiveFrom ? values.effectiveFrom : null,
        effectiveUntil: values.effectiveUntil ? values.effectiveUntil : null,
      };

      return createAvailabilityWindow(itemId, body);
    },
    onSuccess: (data) => {
      if (!data.window) {
        queryClient.invalidateQueries({ queryKey });
        toast.error(availability.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey });
      toast.success(availability.toasts.created);
      onSuccess?.();
    },
    onError: (error) => {
      const status = getCreateAvailabilityWindowErrorStatus(error);

      if (status === 400) {
        toast.error(availability.toasts.errors.invalidWindow);

        return;
      }

      if (status === 403) {
        toast.error(availability.toasts.errors.forbidden);

        return;
      }

      if (status === 404) {
        toast.error(availability.toasts.errors.notFound);

        return;
      }

      toast.error(availability.toasts.errors.generic);
    },
  });

  const daysError =
    form.formState.errors.days?.root ?? form.formState.errors.days;
  const isDaysInvalid = daysError !== undefined;
  const isStartTimeInvalid = form.formState.errors.startTime !== undefined;
  const isEndTimeInvalid = form.formState.errors.endTime !== undefined;
  const isEffectiveFromInvalid =
    form.formState.errors.effectiveFrom !== undefined;
  const isEffectiveUntilInvalid =
    form.formState.errors.effectiveUntil !== undefined;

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
        <Field data-invalid={isDaysInvalid ? "" : undefined}>
          <FieldLabel>{formDictionary.days}</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {DAY_KEYS.map((key) => (
              <Controller
                key={key}
                control={form.control}
                name={`days.${key}`}
                render={({ field }) => (
                  <Button
                    type="button"
                    variant={field.value ? "default" : "outline"}
                    size="sm"
                    disabled={mutation.isPending}
                    onClick={() => field.onChange(!field.value)}
                    aria-pressed={field.value}
                  >
                    {availability.weekdays[key]}
                  </Button>
                )}
              />
            ))}
          </div>
          {isDaysInvalid ? <FieldError errors={[daysError]} /> : null}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={isStartTimeInvalid ? "" : undefined}>
            <FieldLabel htmlFor="availability-start">
              {formDictionary.startTime.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="startTime"
              render={({ field }) => (
                <Input
                  id="availability-start"
                  type="time"
                  placeholder={formDictionary.startTime.placeholder}
                  aria-invalid={isStartTimeInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isStartTimeInvalid ? (
              <FieldError errors={[form.formState.errors.startTime]} />
            ) : null}
          </Field>
          <Field data-invalid={isEndTimeInvalid ? "" : undefined}>
            <FieldLabel htmlFor="availability-end">
              {formDictionary.endTime.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="endTime"
              render={({ field }) => (
                <Input
                  id="availability-end"
                  type="time"
                  placeholder={formDictionary.endTime.placeholder}
                  aria-invalid={isEndTimeInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isEndTimeInvalid ? (
              <FieldError errors={[form.formState.errors.endTime]} />
            ) : null}
            <FieldDescription>
              {formDictionary.overnightHint}
            </FieldDescription>
          </Field>
        </div>
        <Field>
          <FieldLabel>{formDictionary.season}</FieldLabel>
          <div className="grid gap-4 sm:grid-cols-2">
            <Controller
              control={form.control}
              name="effectiveFrom"
              render={({ field }) => (
                <DateField
                  id="availability-effective-from"
                  label={formDictionary.effectiveFrom.label}
                  placeholder={formDictionary.effectiveFrom.placeholder}
                  clearLabel={formDictionary.clearDate}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={mutation.isPending}
                  invalid={isEffectiveFromInvalid}
                />
              )}
            />
            <Controller
              control={form.control}
              name="effectiveUntil"
              render={({ field }) => (
                <DateField
                  id="availability-effective-until"
                  label={formDictionary.effectiveUntil.label}
                  placeholder={formDictionary.effectiveUntil.placeholder}
                  clearLabel={formDictionary.clearDate}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={mutation.isPending}
                  invalid={isEffectiveUntilInvalid}
                />
              )}
            />
          </div>
          {isEffectiveFromInvalid ? (
            <FieldError errors={[form.formState.errors.effectiveFrom]} />
          ) : null}
          {isEffectiveUntilInvalid ? (
            <FieldError errors={[form.formState.errors.effectiveUntil]} />
          ) : null}
        </Field>
      </FieldGroup>
      <DialogFooter className="shrink-0 border-t p-2">
        <Button
          type="submit"
          className="sm:min-w-32"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? <Spinner /> : null}
          {formDictionary.submitLabel.create}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type { AvailabilityWindowFormProps };
export { AvailabilityWindowForm };
