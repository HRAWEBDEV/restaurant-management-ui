"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { ArmchairIcon, TriangleAlertIcon } from "lucide-react";

import type { Dictionary as ReservationsDictionary } from "@/internalization/dictionaries/reservations/dictionary";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import type { Reservation } from "../schemas/reservation-schema";
import { createSeatReservationFormSchema } from "../schemas/reservation-schema";
import type {
  SeatReservationBody,
  SeatReservationFormValues,
} from "../schemas/reservation-schema";
import { formatTemplate } from "@/lib/format-template";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type SeatReservationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The reservation being seated; `null` keeps the form unmounted. */
  reservation: Reservation | null;
  /** The workspace's free, active, unmerged tables. */
  freeTables: FloorTable[];
  dictionary: ReservationsDictionary;
  /** Reflects the owning mutation so the submit button can show a spinner. */
  isPending: boolean;
  /** Receives the validated body; the list owns the mutation itself. */
  onConfirm: (body: SeatReservationBody) => void;
};

/**
 * Seating needs a free table (and, when the party exceeds the table's
 * capacity, an explicit override with a mandatory reason). The dialog hosts
 * its own form with dictionary-built validation and closes through the
 * list — it never closes on a failed submit.
 */
function SeatReservationDialog({
  open,
  onOpenChange,
  reservation,
  freeTables,
  dictionary,
  isPending,
  onConfirm,
}: SeatReservationDialogProps) {
  const seatDialog = dictionary.seatDialog;
  const schema = createSeatReservationFormSchema(seatDialog.messages);

  const form = useForm<SeatReservationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { tableId: "", override: false, reason: "" },
  });

  // `form.watch` cannot be memoized safely under the React compiler, so the
  // two fields that drive the dialog's conditional UI keep local mirrors
  // updated by the same controllers. A fresh opening remounts the dialog
  // (the list keys it by the reservation id), so no reset effect is needed.
  const [selectedTableId, setSelectedTableId] = React.useState("");
  const [isOverriding, setIsOverriding] = React.useState(false);

  const isTableInvalid = form.formState.errors.tableId !== undefined;
  const isReasonInvalid = form.formState.errors.reason !== undefined;

  if (!reservation) return null;

  const selectedTable = freeTables.find(
    (table) => table.id === selectedTableId
  );
  const exceedsCapacity =
    selectedTable !== undefined &&
    selectedTable.seatCount < reservation.partySize;

  const tableItems = freeTables.map((table) => ({
    value: table.id,
    label: `${table.name} · ${formatTemplate(seatDialog.capacity, {
      capacity: String(table.seatCount),
    })}`,
  }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(26rem,100%)]">
        <DialogHeader className="items-start">
          <DialogTitle className="flex items-center gap-2">
            <ArmchairIcon className="size-5" />
            {formatTemplate(seatDialog.title, { name: reservation.guestName })}
          </DialogTitle>
          <DialogDescription>{seatDialog.description}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit((values) =>
            onConfirm(
              values.override
                ? {
                    tableId: values.tableId,
                    overrideCapacity: true,
                    reason: values.reason,
                  }
                : { tableId: values.tableId }
            )
          )}
          className="flex flex-col gap-4"
        >
          <Field data-invalid={isTableInvalid ? "" : undefined}>
            <FieldLabel htmlFor="seat-reservation-table">
              {seatDialog.table.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="tableId"
              render={({ field }) => (
                <Select
                  items={tableItems}
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value ?? "");
                    setSelectedTableId(value ?? "");
                  }}
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="seat-reservation-table"
                    aria-label={seatDialog.table.label}
                    aria-invalid={isTableInvalid}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {tableItems.length > 0 ? (
                      tableItems.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="none" disabled>
                        {seatDialog.table.noFree}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              )}
            />
            {exceedsCapacity ? (
              <p className="flex items-start gap-1.5 text-xs text-destructive">
                <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0" />
                {formatTemplate(seatDialog.capacityMismatch, {
                  capacity: String(selectedTable.seatCount),
                  partySize: String(reservation.partySize),
                })}
              </p>
            ) : null}
            {isTableInvalid ? (
              <FieldError errors={[form.formState.errors.tableId]} />
            ) : null}
          </Field>
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="seat-override">
                {seatDialog.override.label}
              </FieldLabel>
              <Controller
                control={form.control}
                name="override"
                render={({ field }) => (
                  <Switch
                    id="seat-override"
                    checked={field.value}
                    onCheckedChange={(checked) => {
                      field.onChange(checked);
                      setIsOverriding(checked);
                    }}
                    disabled={isPending || tableItems.length === 0}
                  />
                )}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {seatDialog.override.description}
            </p>
          </Field>
          {isOverriding ? (
            <Field data-invalid={isReasonInvalid ? "" : undefined}>
              <FieldLabel htmlFor="seat-reason">
                {seatDialog.reason.label}
              </FieldLabel>
              <Controller
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <Textarea
                    id="seat-reason"
                    placeholder={seatDialog.reason.placeholder}
                    aria-invalid={isReasonInvalid}
                    disabled={isPending}
                    autoFocus
                    {...field}
                  />
                )}
              />
              {isReasonInvalid ? (
                <FieldError errors={[form.formState.errors.reason]} />
              ) : null}
            </Field>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              {seatDialog.cancel}
            </Button>
            <Button type="submit" disabled={isPending || tableItems.length === 0}>
              {isPending ? <Spinner /> : null}
              {seatDialog.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export type { SeatReservationDialogProps };
export { SeatReservationDialog };
