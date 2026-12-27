"use client";

import { useMemo } from "react";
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

import {
  createConversionFormSchema,
} from "../schemas/inventory-conversion-schema";
import type { ConversionFormValues } from "../schemas/inventory-conversion-schema";
import {
  INVENTORY_CONVERSIONS_PATH,
  createConversion,
  getCreateConversionErrorStatus,
} from "../services/inventory-conversion-service";

type ConversionFormProps = {
  dictionary: InventoryDictionary["conversions"];
  onSuccess?: () => void;
  /**
   * When hosted in the create dialog the form fills the dialog height:
   * the fields scroll and the submit button stays pinned in a sticky footer.
   */
} & React.ComponentProps<"form">;

/**
 * Conversions are declare-once rows — there is no update route, so this
 * form only ever creates. A wrong factor is deleted and re-declared from
 * the list's row menu.
 */
function ConversionForm({
  dictionary,
  onSuccess,
  className,
  ...props
}: ConversionFormProps) {
  const queryClient = useQueryClient();

  const schema = useMemo(
    () => createConversionFormSchema(dictionary.form.messages),
    [dictionary],
  );

  const form = useForm<ConversionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fromUnit: "", toUnit: "", factor: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: ConversionFormValues) =>
      createConversion({
        fromUnit: values.fromUnit.trim(),
        toUnit: values.toUnit.trim(),
        factor: Number(values.factor),
      }),
    onSuccess: async (data) => {
      if (!data.conversion) {
        queryClient.invalidateQueries({ queryKey: [INVENTORY_CONVERSIONS_PATH] });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [INVENTORY_CONVERSIONS_PATH] });

      toast.success(dictionary.toasts.created);
      onSuccess?.();
    },
    onError: (error) => {
      const status = getCreateConversionErrorStatus(error);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.duplicatePair);

        return;
      }

      if (status === 400) {
        toast.error(dictionary.toasts.errors.selfPair);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const isFromUnitInvalid = form.formState.errors.fromUnit !== undefined;
  const isToUnitInvalid = form.formState.errors.toUnit !== undefined;
  const isFactorInvalid = form.formState.errors.factor !== undefined;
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={isFromUnitInvalid ? "" : undefined}>
            <FieldLabel htmlFor="conversion-from-unit">
              {dictionary.form.fromUnit.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="fromUnit"
              render={({ field }) => (
                <Input
                  id="conversion-from-unit"
                  placeholder={dictionary.form.fromUnit.placeholder}
                  aria-invalid={isFromUnitInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isFromUnitInvalid ? (
              <FieldError errors={[form.formState.errors.fromUnit]} />
            ) : null}
          </Field>
          <Field data-invalid={isToUnitInvalid ? "" : undefined}>
            <FieldLabel htmlFor="conversion-to-unit">
              {dictionary.form.toUnit.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="toUnit"
              render={({ field }) => (
                <Input
                  id="conversion-to-unit"
                  placeholder={dictionary.form.toUnit.placeholder}
                  aria-invalid={isToUnitInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isToUnitInvalid ? (
              <FieldError errors={[form.formState.errors.toUnit]} />
            ) : null}
          </Field>
        </div>
        <Field data-invalid={isFactorInvalid ? "" : undefined}>
          <FieldLabel htmlFor="conversion-factor">
            {dictionary.form.factor.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="factor"
            render={({ field }) => (
              <Input
                id="conversion-factor"
                type="text"
                inputMode="decimal"
                className="tabular-nums"
                aria-invalid={isFactorInvalid}
                disabled={mutation.isPending}
                {...field}
              />
            )}
          />
          {isFactorInvalid ? (
            <FieldError errors={[form.formState.errors.factor]} />
          ) : (
            <FieldDescription>{dictionary.form.factor.hint}</FieldDescription>
          )}
        </Field>
      </FieldGroup>
      <DialogFooter className="shrink-0 border-t p-2">
        <Button
          type="submit"
          className="sm:min-w-32"
          disabled={mutation.isPending || !isDirty}
        >
          {mutation.isPending ? <Spinner /> : null}
          {dictionary.form.submitLabel.create}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type { ConversionFormProps };
export { ConversionForm };
