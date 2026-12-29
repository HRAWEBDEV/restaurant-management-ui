"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

import { INVENTORY_INGREDIENTS_PATH, getIngredients } from "../services/inventory-ingredient-service";
import {
  createMovementFormSchema,
} from "../schemas/inventory-movement-schema";
import type {
  MovementFormValues,
  MovementMode,
} from "../schemas/inventory-movement-schema";
import {
  INVENTORY_STOCK_PATH,
} from "../services/inventory-stock-service";
import {
  getRecordMovementErrorStatus,
  recordAdjustment,
  recordWaste,
} from "../services/inventory-movement-service";

type MovementFormProps = {
  /** Which entry point the form submits to. */
  mode: MovementMode;
  dictionary: InventoryDictionary["wasteAdjustments"];
  onSuccess?: () => void;
  /**
   * When hosted in the dialog the form fills the dialog height: the fields
   * scroll and the submit button stays pinned in a sticky footer.
   */
} & React.ComponentProps<"form">;

/**
 * The shared waste / manual-adjustment form — one surface, two sign
 * disciplines. The ingredient select reads the shared ingredients cache
 * (the same `[INVENTORY_INGREDIENTS_PATH]` key the ingredients list and
 * forms use); archived ingredients stay selectable because their stock is
 * still real. Picking an ingredient prefills the unit with its base unit —
 * the base unit is always a valid movement unit, and the field stays
 * editable for any declared conversion unit.
 */
function MovementForm({
  mode,
  dictionary,
  onSuccess,
  className,
  ...props
}: MovementFormProps) {
  const queryClient = useQueryClient();

  const modeDictionary = mode === "waste" ? dictionary.waste : dictionary.adjustment;

  const ingredientsQuery = useQuery({
    queryKey: [INVENTORY_INGREDIENTS_PATH],
    queryFn: getIngredients,
  });

  const ingredients = ingredientsQuery.data?.ingredients ?? null;

  const schema = useMemo(
    () => createMovementFormSchema(dictionary.messages, mode),
    [dictionary, mode],
  );

  const form = useForm<MovementFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { ingredientId: "", quantity: "", unit: "", reason: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: MovementFormValues) => {
      const body = {
        ingredientId: values.ingredientId,
        quantity: Number(values.quantity),
        unit: values.unit.trim(),
        reason: values.reason.trim(),
      };

      return mode === "waste" ? recordWaste(body) : recordAdjustment(body);
    },
    onSuccess: () => {
      // The movement changes the projection the stock page shows; the
      // below-par variant shares the path key prefix, so one invalidation
      // catches both cache entries.
      queryClient.invalidateQueries({ queryKey: [INVENTORY_STOCK_PATH] });

      toast.success(dictionary.toasts.created);

      onSuccess?.();
    },
    onError: (error) => {
      const status = getRecordMovementErrorStatus(error);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.conversionMissing);

        return;
      }

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const isIngredientInvalid = form.formState.errors.ingredientId !== undefined;
  const isQuantityInvalid = form.formState.errors.quantity !== undefined;
  const isUnitInvalid = form.formState.errors.unit !== undefined;
  const isReasonInvalid = form.formState.errors.reason !== undefined;
  const isDirty = form.formState.isDirty;

  const ingredientItems = useMemo(
    () =>
      (ingredients ?? []).map((ingredient) => ({
        value: ingredient.id,
        label: ingredient.isActive
          ? ingredient.name
          : `${ingredient.name} (${dictionary.archivedLabel})`,
      })),
    [ingredients, dictionary.archivedLabel],
  );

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
        <Field data-invalid={isIngredientInvalid ? "" : undefined}>
          <FieldLabel htmlFor="movement-ingredient">
            {dictionary.form.ingredient.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="ingredientId"
            render={({ field }) => (
              <Select
                items={ingredientItems}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value ?? "");

                  // Prefill the unit with the picked ingredient's base
                  // unit — the base unit itself is always convertible.
                  const ingredient = ingredients?.find(
                    (candidate) => candidate.id === value
                  );

                  if (ingredient) {
                    form.setValue("unit", ingredient.baseUnit);
                  }
                }}
                disabled={mutation.isPending || ingredientsQuery.isPending}
              >
                <SelectTrigger
                  id="movement-ingredient"
                  aria-label={dictionary.form.ingredient.label}
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ingredientItems.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {isIngredientInvalid ? (
            <FieldError errors={[form.formState.errors.ingredientId]} />
          ) : null}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={isQuantityInvalid ? "" : undefined}>
            <FieldLabel htmlFor="movement-quantity">
              {dictionary.form.quantity.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <Input
                  id="movement-quantity"
                  type="text"
                  inputMode="decimal"
                  className="tabular-nums"
                  aria-invalid={isQuantityInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isQuantityInvalid ? (
              <FieldError errors={[form.formState.errors.quantity]} />
            ) : (
              <FieldDescription>{modeDictionary.quantityHint}</FieldDescription>
            )}
          </Field>
          <Field data-invalid={isUnitInvalid ? "" : undefined}>
            <FieldLabel htmlFor="movement-unit">
              {dictionary.form.unit.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="unit"
              render={({ field }) => (
                <Input
                  id="movement-unit"
                  placeholder={dictionary.form.unit.placeholder}
                  maxLength={50}
                  aria-invalid={isUnitInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isUnitInvalid ? (
              <FieldError errors={[form.formState.errors.unit]} />
            ) : (
              <FieldDescription>{dictionary.form.unit.hint}</FieldDescription>
            )}
          </Field>
        </div>
        <Field data-invalid={isReasonInvalid ? "" : undefined}>
          <FieldLabel htmlFor="movement-reason">
            {dictionary.form.reason.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="reason"
            render={({ field }) => (
              <Input
                id="movement-reason"
                placeholder={dictionary.form.reason.placeholder}
                maxLength={255}
                aria-invalid={isReasonInvalid}
                disabled={mutation.isPending}
                {...field}
              />
            )}
          />
          {isReasonInvalid ? (
            <FieldError errors={[form.formState.errors.reason]} />
          ) : null}
        </Field>
      </FieldGroup>
      <DialogFooter className="shrink-0 border-t p-2">
        <Button
          type="submit"
          className="sm:min-w-32"
          disabled={mutation.isPending || !isDirty}
        >
          {mutation.isPending ? <Spinner /> : null}
          {dictionary.form.submit}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type { MovementFormProps };
export { MovementForm };
