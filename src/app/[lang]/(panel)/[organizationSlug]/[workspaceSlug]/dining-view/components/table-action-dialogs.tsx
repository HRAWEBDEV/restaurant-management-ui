"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { ArmchairIcon, DoorOpenIcon } from "lucide-react";

import type { Dictionary } from "@/internalization/dictionaries/dining-view/dictionary";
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
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { formatTemplate } from "@/lib/format-template";

import {
  createSeatFormSchema,
  createWalkOutFormSchema,
} from "../schemas/table-ops-schema";
import type {
  SeatFormValues,
  SeatTableBody,
  WalkOutFormValues,
} from "../schemas/table-ops-schema";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

type TableActionDialogBaseProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The table the operation applies to; `null` keeps the form unmounted. */
  table: FloorTable | null;
  dictionary: Dictionary;
  /** Reflects the owning mutation so the submit button can show a spinner. */
  isPending: boolean;
};

type SeatPartyDialogProps = TableActionDialogBaseProps & {
  /** Receives the validated body; the provider owns the mutation itself. */
  onConfirm: (body: SeatTableBody) => void;
};

type WalkOutDialogProps = TableActionDialogBaseProps & {
  onConfirm: (body: { to: "free"; reason: string }) => void;
};

/**
 * The two operational actions that need an extra input before they can
 * reach the engine: walk-in seating asks for the party size, and the
 * walk-out edge (`seated -> free`) requires a reason. Both host their own
 * form with dictionary-built validation and close through the provider —
 * the dialogs never close on a failed submit.
 */
function SeatPartyDialog({
  open,
  onOpenChange,
  table,
  dictionary,
  isPending,
  onConfirm,
}: SeatPartyDialogProps) {
  const dialog = dictionary.tableOps.seatDialog;
  const schema = createSeatFormSchema(dialog.messages);

  const form = useForm<SeatFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { partySize: "" },
  });

  // The dialog stays mounted in the provider tree; each opening starts a
  // fresh form instead of showing the previous table's input.
  React.useEffect(() => {
    if (open) form.reset();
  }, [open, form]);

  const isPartySizeInvalid = form.formState.errors.partySize !== undefined;

  if (!table) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(24rem,100%)]">
        <DialogHeader className="items-start">
          <DialogTitle className="flex items-center gap-2">
            <ArmchairIcon className="size-5" />
            {formatTemplate(dialog.title, { name: table.name })}
          </DialogTitle>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit((values) =>
            onConfirm({ partySize: Number(values.partySize) })
          )}
          className="flex flex-col gap-4"
        >
          <Field data-invalid={isPartySizeInvalid ? "" : undefined}>
            <FieldLabel htmlFor="seat-party-size">
              {dialog.partySize.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="partySize"
              render={({ field }) => (
                <Input
                  id="seat-party-size"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder={dialog.partySize.placeholder}
                  aria-invalid={isPartySizeInvalid}
                  disabled={isPending}
                  autoFocus
                  {...field}
                />
              )}
            />
            {isPartySizeInvalid ? (
              <FieldError errors={[form.formState.errors.partySize]} />
            ) : null}
          </Field>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              {dialog.cancel}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Spinner /> : null}
              {dialog.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function WalkOutDialog({
  open,
  onOpenChange,
  table,
  dictionary,
  isPending,
  onConfirm,
}: WalkOutDialogProps) {
  const dialog = dictionary.tableOps.walkOutDialog;
  const schema = createWalkOutFormSchema(dialog.messages);

  const form = useForm<WalkOutFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { reason: "" },
  });

  // The dialog stays mounted in the provider tree; each opening starts a
  // fresh form instead of showing the previous table's input.
  React.useEffect(() => {
    if (open) form.reset();
  }, [open, form]);

  const isReasonInvalid = form.formState.errors.reason !== undefined;

  if (!table) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(24rem,100%)]">
        <DialogHeader className="items-start">
          <DialogTitle className="flex items-center gap-2">
            <DoorOpenIcon className="size-5" />
            {formatTemplate(dialog.title, { name: table.name })}
          </DialogTitle>
          <DialogDescription>{dialog.description}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit((values) =>
            onConfirm({ to: "free", reason: values.reason })
          )}
          className="flex flex-col gap-4"
        >
          <Field data-invalid={isReasonInvalid ? "" : undefined}>
            <FieldLabel htmlFor="walk-out-reason">{dialog.reason.label}</FieldLabel>
            <Controller
              control={form.control}
              name="reason"
              render={({ field }) => (
                <Textarea
                  id="walk-out-reason"
                  placeholder={dialog.reason.placeholder}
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
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              {dialog.cancel}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Spinner /> : null}
              {dialog.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export type {
  SeatPartyDialogProps,
  WalkOutDialogProps,
};
export { SeatPartyDialog, WalkOutDialog };
