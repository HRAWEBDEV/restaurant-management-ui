"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { cn } from "@/lib/utils";
import { minorUnitsToInputString, parseSignedMinorUnits } from "@/lib/format-money";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { CurrencyInput } from "@/components/currency-input";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

import { createModifierFormSchema } from "../schemas/catalog-modifier-schema";
import type {
  CatalogModifier,
  CatalogModifierGroup,
  ModifierFormValues,
} from "../schemas/catalog-modifier-schema";
import {
  createModifier,
  getCreateModifierErrorStatus,
  getGroupModifiersPath,
  getUpdateModifierErrorStatus,
  updateModifier,
} from "../services/catalog-modifier-service";

type ModifierFormProps = {
  /** The group whose modifiers are being edited. */
  group: CatalogModifierGroup;
  /** The modifier to edit, or `null` to create a new one. */
  modifier: CatalogModifier | null;
  /** The active workspace's currency and minor-unit exponent for the delta field. */
  currency: string;
  minorUnits: number;
  dictionary: MenuDictionary["modifierGroups"];
  onSuccess?: () => void;
  /**
   * Rendered at the inline start of the footer, before the submit button —
   * the host dialog's secondary affordance (e.g. the history button).
   */
  footerLeading?: React.ReactNode;
} & React.ComponentProps<"form">;

/** The price-delta input is a major-unit decimal string. */
function toFormValues(
  modifier: CatalogModifier | null,
  minorUnits: number,
): ModifierFormValues {
  return {
    name: modifier?.name ?? "",
    priceDelta:
      modifier === null ? "" : minorUnitsToInputString(modifier.priceDelta, minorUnits),
  };
}

function ModifierForm({
  group,
  modifier,
  currency,
  minorUnits,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: ModifierFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = modifier === null;
  const formDictionary = dictionary.modifierForm;

  const schema = useMemo(
    () => createModifierFormSchema(formDictionary.messages),
    [formDictionary],
  );

  const form = useForm<ModifierFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(modifier, minorUnits),
    resetOptions: { keepDirtyValues: true },
  });

  const mutation = useMutation({
    mutationFn: (values: ModifierFormValues) => {
      const priceDelta = parseSignedMinorUnits(values.priceDelta, minorUnits);

      if (priceDelta === null) {
        throw new Error("price delta did not parse after schema validation");
      }

      const body = { name: values.name, priceDelta };

      return isCreateMode
        ? createModifier(group.id, body)
        : updateModifier(group.id, modifier.id, body);
    },
    onSuccess: async (data) => {
      if (!data.modifier) {
        queryClient.invalidateQueries({
          queryKey: [getGroupModifiersPath(group.id)],
        });
        toast.error(dictionary.manager.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({
        queryKey: [getGroupModifiersPath(group.id)],
      });

      toast.success(
        isCreateMode
          ? dictionary.manager.toasts.created
          : dictionary.manager.toasts.updated,
      );
      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateModifierErrorStatus(error)
        : getUpdateModifierErrorStatus(error);

      if (status === 409) {
        toast.error(dictionary.manager.toasts.errors.nameConflict);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.manager.toasts.errors.forbidden);

        return;
      }

      if (status === 404) {
        toast.error(dictionary.manager.toasts.errors.notFound);

        return;
      }

      toast.error(dictionary.manager.toasts.errors.generic);
    },
  });

  const isNameInvalid = form.formState.errors.name !== undefined;
  const isPriceDeltaInvalid = form.formState.errors.priceDelta !== undefined;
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
          <FieldLabel htmlFor="modifier-name">
            {formDictionary.name.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                id="modifier-name"
                placeholder={formDictionary.name.placeholder}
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
        <Field data-invalid={isPriceDeltaInvalid ? "" : undefined}>
          <FieldLabel htmlFor="modifier-price-delta">
            {formDictionary.priceDelta.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="priceDelta"
            render={({ field }) => (
              <CurrencyInput
                id="modifier-price-delta"
                currency={currency}
                minorUnits={minorUnits}
                placeholder="0"
                aria-invalid={isPriceDeltaInvalid}
                disabled={mutation.isPending}
                value={field.value}
                onValueChange={(values) => field.onChange(values.value)}
              />
            )}
          />
          <FieldDescription>{formDictionary.priceDelta.hint}</FieldDescription>
          {isPriceDeltaInvalid ? (
            <FieldError errors={[form.formState.errors.priceDelta]} />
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

export type { ModifierFormProps };
export { ModifierForm };
