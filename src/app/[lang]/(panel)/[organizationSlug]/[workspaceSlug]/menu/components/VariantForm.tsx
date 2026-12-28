"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { cn } from "@/lib/utils";
import {
  minorUnitsToInputString,
  parseSignedMinorUnits,
} from "@/lib/format-money";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { CurrencyInput } from "@/components/currency-input";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

import { createVariantFormSchema } from "../schemas/catalog-item-schema";
import type {
  ItemVariant,
  UpdateItemVariantBody,
  VariantFormValues,
} from "../schemas/catalog-item-schema";
import {
  createItemVariant,
  getCreateItemVariantErrorStatus,
  getItemVariantsPath,
  getUpdateItemVariantErrorStatus,
  updateItemVariant,
} from "../services/catalog-item-service";

type VariantFormProps = {
  /** The item whose variants are being edited. */
  itemId: string;
  /** The variant to edit, or `null` to create a new one. */
  variant: ItemVariant | null;
  /** The active workspace's currency and minor-unit exponent for the delta field. */
  currency: string;
  minorUnits: number;
  dictionary: MenuDictionary["items"];
  onSuccess?: () => void;
  /**
   * Rendered at the inline start of the footer, before the submit button —
   * the host dialog's secondary affordance (e.g. the history button).
   */
  footerLeading?: React.ReactNode;
} & React.ComponentProps<"form">;

/** The price-delta input is a signed major-unit decimal string. */
function toFormValues(
  variant: ItemVariant | null,
  minorUnits: number,
): VariantFormValues {
  return {
    name: variant?.name ?? "",
    priceDelta:
      variant === null
        ? ""
        : minorUnitsToInputString(variant.priceDelta, minorUnits),
    isDefault: variant?.isDefault ?? false,
  };
}

function VariantForm({
  itemId,
  variant,
  currency,
  minorUnits,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: VariantFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = variant === null;
  const editor = dictionary.editor;
  const formDictionary = editor.variantForm;

  const schema = React.useMemo(
    () => createVariantFormSchema(formDictionary.messages),
    [formDictionary],
  );

  const form = useForm<VariantFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(variant, minorUnits),
    resetOptions: { keepDirtyValues: true },
  });

  const queryKey = React.useMemo(
    () => [getItemVariantsPath(itemId)],
    [itemId],
  );

  const mutation = useMutation({
    mutationFn: (values: VariantFormValues) => {
      const priceDelta = parseSignedMinorUnits(values.priceDelta, minorUnits);

      if (priceDelta === null) {
        throw new Error("price delta did not parse after schema validation");
      }

      return isCreateMode
        ? createItemVariant(itemId, {
            name: values.name,
            priceDelta,
            isDefault: values.isDefault,
          })
        : updateItemVariant(itemId, variant.id, {
            name: values.name,
            priceDelta,
            isDefault: values.isDefault,
          } satisfies UpdateItemVariantBody);
    },
    onSuccess: (data) => {
      if (!data.variant) {
        queryClient.invalidateQueries({ queryKey });
        toast.error(editor.variants.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey });

      toast.success(
        isCreateMode
          ? editor.variants.toasts.created
          : editor.variants.toasts.updated,
      );
      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateItemVariantErrorStatus(error)
        : getUpdateItemVariantErrorStatus(error);

      if (status === 409) {
        toast.error(
          // A 409 on update is either a duplicate name or an attempt to
          // unset the default flag on the current default variant.
          isCreateMode
            ? editor.variants.toasts.errors.nameConflict
            : editor.variants.toasts.errors.defaultConflict,
        );

        return;
      }

      if (status === 403) {
        toast.error(editor.variants.toasts.errors.forbidden);

        return;
      }

      if (status === 404) {
        toast.error(editor.variants.toasts.errors.notFound);

        return;
      }

      toast.error(editor.variants.toasts.errors.generic);
    },
  });

  const isNameInvalid = form.formState.errors.name !== undefined;
  const isPriceDeltaInvalid = form.formState.errors.priceDelta !== undefined;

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
          <FieldLabel htmlFor="menu-item-variant-name">
            {formDictionary.name.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                id="menu-item-variant-name"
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
          <FieldLabel htmlFor="menu-item-variant-price-delta">
            {formDictionary.priceDelta.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="priceDelta"
            render={({ field }) => (
              <CurrencyInput
                id="menu-item-variant-price-delta"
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
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="menu-item-variant-default">
              {formDictionary.isDefault.label}
            </FieldLabel>
            <FieldDescription>
              {formDictionary.isDefault.hint}
            </FieldDescription>
          </FieldContent>
          <Controller
            control={form.control}
            name="isDefault"
            render={({ field }) => (
              <Switch
                id="menu-item-variant-default"
                checked={field.value}
                onCheckedChange={field.onChange}
                disabled={mutation.isPending}
              />
            )}
          />
        </Field>
      </FieldGroup>
      <DialogFooter className="shrink-0 border-t p-2">
        {footerLeading ? <div className="me-auto">{footerLeading}</div> : null}
        <Button
          type="submit"
          className="sm:min-w-32"
          disabled={mutation.isPending}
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

export type { VariantFormProps };
export { VariantForm };
