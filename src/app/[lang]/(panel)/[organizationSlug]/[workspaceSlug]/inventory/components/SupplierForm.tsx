"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

import {
  createSupplierFormSchema,
} from "../schemas/inventory-supplier-schema";
import type {
  SupplierFormValues,
  InventorySupplier,
} from "../schemas/inventory-supplier-schema";
import {
  INVENTORY_SUPPLIERS_PATH,
  createSupplier,
  getCreateSupplierErrorStatus,
  getUpdateSupplierErrorStatus,
  updateSupplier,
} from "../services/inventory-supplier-service";

type SupplierFormProps = {
  /** The supplier to edit, or `null` to create a new one. */
  supplier: InventorySupplier | null;
  dictionary: InventoryDictionary["suppliers"];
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

/** An empty contact field means "cleared" and is sent as `null`. */
function toBody(
  values: SupplierFormValues
): { name: string; email: string | null; phone: string | null; notes: string | null } {
  return {
    name: values.name,
    email: values.email ? values.email : null,
    phone: values.phone ? values.phone : null,
    notes: values.notes ? values.notes : null,
  };
}

function SupplierForm({
  supplier,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: SupplierFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = supplier === null;

  const schema = useMemo(
    () => createSupplierFormSchema(dictionary.form.messages),
    [dictionary],
  );

  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(schema),
    values: {
      name: supplier?.name ?? "",
      email: supplier?.email ?? "",
      phone: supplier?.phone ?? "",
      notes: supplier?.notes ?? "",
    },
    resetOptions: { keepDirtyValues: true },
  });

  // Create mode only: when off, a successful save clears the name and the
  // contact details and refocuses the name field so suppliers can be entered
  // back to back.
  const [closeAfterSave, setCloseAfterSave] = useState(true);

  const mutation = useMutation({
    mutationFn: (values: SupplierFormValues) =>
      isCreateMode
        ? createSupplier(toBody(values))
        : updateSupplier(supplier.id, toBody(values)),
    onSuccess: async (data) => {
      if (!data.supplier) {
        queryClient.invalidateQueries({ queryKey: [INVENTORY_SUPPLIERS_PATH] });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [INVENTORY_SUPPLIERS_PATH] });

      toast.success(
        isCreateMode ? dictionary.toasts.created : dictionary.toasts.updated
      );

      // "Close after save" off in create mode: keep the dialog open for the
      // next supplier — clear name and contact details, focus the name.
      if (isCreateMode && !closeAfterSave) {
        form.reset(
          { name: "", email: "", phone: "", notes: "" },
          // keepFieldsRef preserves the field registrations (setFocus reads
          // them) and keepDefaultValues makes the cleared state the new
          // pristine baseline, so the submit button re-disables until the
          // next supplier is typed.
          { keepFieldsRef: true, keepDefaultValues: true, keepDirty: false, keepDirtyValues: false }
        );
        form.setFocus("name", { shouldSelect: true });

        return;
      }

      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateSupplierErrorStatus(error)
        : getUpdateSupplierErrorStatus(error);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.nameConflict);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const isNameInvalid = form.formState.errors.name !== undefined;
  const isEmailInvalid = form.formState.errors.email !== undefined;
  const isPhoneInvalid = form.formState.errors.phone !== undefined;
  // The confirm button stays disabled until the form data actually differs
  // from the initially rendered values (RHF `isDirty`).
  const isDirty = form.formState.isDirty;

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
        <Field data-invalid={isNameInvalid ? "" : undefined}>
          <FieldLabel htmlFor="supplier-name">
            {dictionary.form.name.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                id="supplier-name"
                placeholder={dictionary.form.name.placeholder}
                aria-invalid={isNameInvalid}
                disabled={mutation.isPending}
                {...field}
              />
            )}
          />
          {isNameInvalid ? (
            <FieldError errors={[form.formState.errors.name]} />
          ) : null}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={isEmailInvalid ? "" : undefined}>
            <FieldLabel htmlFor="supplier-email">
              {dictionary.form.email.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="email"
              render={({ field }) => (
                <Input
                  id="supplier-email"
                  type="email"
                  placeholder={dictionary.form.email.placeholder}
                  aria-invalid={isEmailInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isEmailInvalid ? (
              <FieldError errors={[form.formState.errors.email]} />
            ) : null}
          </Field>
          <Field data-invalid={isPhoneInvalid ? "" : undefined}>
            <FieldLabel htmlFor="supplier-phone">
              {dictionary.form.phone.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="phone"
              render={({ field }) => (
                <Input
                  id="supplier-phone"
                  type="tel"
                  placeholder={dictionary.form.phone.placeholder}
                  aria-invalid={isPhoneInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isPhoneInvalid ? (
              <FieldError errors={[form.formState.errors.phone]} />
            ) : null}
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="supplier-notes">
            {dictionary.form.notes.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="notes"
            render={({ field }) => (
              <Input
                id="supplier-notes"
                placeholder={dictionary.form.notes.placeholder}
                disabled={mutation.isPending}
                {...field}
              />
            )}
          />
        </Field>
        {isCreateMode ? (
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="supplier-close-after-save">
                {dictionary.form.closeAfterSave.label}
              </FieldLabel>
              <Switch
                id="supplier-close-after-save"
                checked={closeAfterSave}
                onCheckedChange={(checked) => setCloseAfterSave(checked)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {dictionary.form.closeAfterSave.description}
            </p>
          </Field>
        ) : null}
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
            ? dictionary.form.submitLabel.create
            : dictionary.form.submitLabel.edit}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type { SupplierFormProps };
export { SupplierForm };
