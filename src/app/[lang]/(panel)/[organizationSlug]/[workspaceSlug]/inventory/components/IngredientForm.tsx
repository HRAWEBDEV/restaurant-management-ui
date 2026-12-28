"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { cn } from "@/lib/utils";
import {
  minorUnitsToInputString,
  parseMinorUnits,
} from "@/lib/format-money";
import { CurrencyInput } from "@/components/currency-input";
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
import { Switch } from "@/components/ui/switch";

import {
  createIngredientFormSchema,
} from "../schemas/inventory-ingredient-schema";
import type {
  IngredientFormValues,
  InventoryIngredient,
} from "../schemas/inventory-ingredient-schema";
import {
  INVENTORY_INGREDIENTS_PATH,
  createIngredient,
  getCreateIngredientErrorStatus,
  getUpdateIngredientErrorStatus,
  updateIngredient,
} from "../services/inventory-ingredient-service";
import {
  INVENTORY_SUPPLIERS_PATH,
  getSuppliers,
} from "../services/inventory-supplier-service";

type IngredientFormProps = {
  /** The ingredient to edit, or `null` to create a new one. */
  ingredient: InventoryIngredient | null;
  dictionary: InventoryDictionary["ingredients"];
  /** The active workspace's currency and minor-unit exponent for the cost field. */
  workspaceCurrency: string;
  workspaceMinorUnits: number;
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

function toFormValues(
  ingredient: InventoryIngredient | null,
  minorUnits: number
): IngredientFormValues {
  return {
    name: ingredient?.name ?? "",
    baseUnit: ingredient?.baseUnit ?? "gram",
    cost: ingredient
      ? minorUnitsToInputString(ingredient.costPerBaseUnit, minorUnits)
      : "",
    supplierId: ingredient?.supplierId ?? "",
  };
}

/** An empty supplier id means "no supplier" and is sent as `null`. */
function toBody(
  values: IngredientFormValues,
  costPerBaseUnit: number
): {
  name: string;
  baseUnit: "gram" | "ml" | "each";
  costPerBaseUnit: number;
  supplierId: string | null;
} {
  return {
    name: values.name,
    baseUnit: values.baseUnit,
    costPerBaseUnit,
    supplierId: values.supplierId ? values.supplierId : null,
  };
}

function IngredientForm({
  ingredient,
  dictionary,
  workspaceCurrency,
  workspaceMinorUnits,
  onSuccess,
  footerLeading,
  className,
  ...props
}: IngredientFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = ingredient === null;

  const schema = useMemo(
    () =>
      createIngredientFormSchema(dictionary.form.messages, workspaceMinorUnits),
    [dictionary, workspaceMinorUnits],
  );

  const form = useForm<IngredientFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(ingredient, workspaceMinorUnits),
    resetOptions: { keepDirtyValues: true },
  });

  // Create mode only: when off, a successful save clears the name and cost
  // and refocuses the name field so ingredients can be entered back to back.
  const [closeAfterSave, setCloseAfterSave] = useState(true);

  // Reference list for the supplier select. The full supplier CRUD surface
  // lands with its own page; this read shares the suppliers cache key.
  const suppliersQuery = useQuery({
    queryKey: [INVENTORY_SUPPLIERS_PATH],
    queryFn: getSuppliers,
  });

  const supplierItems = useMemo(() => {
    const suppliers = suppliersQuery.data?.suppliers ?? [];

    return suppliers
      .filter((supplier) => supplier.isActive)
      .map((supplier) => ({
        value: supplier.id,
        label: supplier.name,
      }));
  }, [suppliersQuery.data]);

  const mutation = useMutation({
    mutationFn: (body: {
      name: string;
      baseUnit: "gram" | "ml" | "each";
      costPerBaseUnit: number;
      supplierId: string | null;
    }) =>
      isCreateMode
        ? createIngredient(body)
        : updateIngredient(ingredient.id, body),
    onSuccess: async (data) => {
      if (!data.ingredient) {
        queryClient.invalidateQueries({ queryKey: [INVENTORY_INGREDIENTS_PATH] });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [INVENTORY_INGREDIENTS_PATH] });

      toast.success(
        isCreateMode ? dictionary.toasts.created : dictionary.toasts.updated
      );

      // "Close after save" off in create mode: keep the dialog open for the
      // next ingredient — clear name and cost, keep the base unit and
      // supplier, focus the name.
      if (isCreateMode && !closeAfterSave) {
        form.reset(
          {
            name: "",
            cost: "",
            baseUnit: form.getValues("baseUnit"),
            supplierId: form.getValues("supplierId"),
          },
          // keepFieldsRef preserves the field registrations (setFocus reads
          // them) and keepDefaultValues makes the cleared state the new
          // pristine baseline, so the submit button re-disables until the
          // next ingredient is typed.
          { keepFieldsRef: true, keepDefaultValues: true, keepDirty: false, keepDirtyValues: false }
        );
        form.setFocus("name", { shouldSelect: true });

        return;
      }

      onSuccess?.();
    },
    onError: (error, variables) => {
      const status = isCreateMode
        ? getCreateIngredientErrorStatus(error)
        : getUpdateIngredientErrorStatus(error);

      if (status === 409) {
        // Both 409 causes share the engine's generic conflict code; the
        // form disambiguates from its own state — a base-unit edit is the
        // ledger-locked change, anything else is the name uniqueness.
        const isBaseUnitChange =
          !isCreateMode && variables.baseUnit !== ingredient.baseUnit;

        toast.error(
          isBaseUnitChange
            ? dictionary.toasts.errors.baseUnitLocked
            : dictionary.toasts.errors.nameConflict
        );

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
  const isCostInvalid = form.formState.errors.cost !== undefined;
  // The confirm button stays disabled until the form data actually differs
  // from the initially rendered values (RHF `isDirty`).
  const isDirty = form.formState.isDirty;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => {
        // The schema guarantees a parseable non-negative cost; the null
        // guard keeps the type honest without an assertion.
        const costPerBaseUnit = parseMinorUnits(
          values.cost,
          workspaceMinorUnits
        );

        if (costPerBaseUnit === null) return;

        mutation.mutate(toBody(values, costPerBaseUnit));
      })}
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-0 overflow-hidden",
        className,
      )}
      {...props}
    >
      <FieldGroup className="min-h-0 flex-1 gap-4 overflow-x-hidden overflow-y-auto p-6">
        <Field data-invalid={isNameInvalid ? "" : undefined}>
          <FieldLabel htmlFor="ingredient-name">
            {dictionary.form.name.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                id="ingredient-name"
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
          <Field>
            <FieldLabel htmlFor="ingredient-base-unit">
              {dictionary.form.baseUnit.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="baseUnit"
              render={({ field }) => (
                <Select
                  items={[
                    { value: "gram", label: "g" },
                    { value: "ml", label: "ml" },
                    { value: "each", label: "ea" },
                  ]}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value ?? "gram")}
                  disabled={mutation.isPending}
                >
                  <SelectTrigger
                    id="ingredient-base-unit"
                    aria-label={dictionary.form.baseUnit.label}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gram">g</SelectItem>
                    <SelectItem value="ml">ml</SelectItem>
                    <SelectItem value="each">ea</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            <FieldDescription>{dictionary.form.baseUnit.hint}</FieldDescription>
          </Field>
          <Field data-invalid={isCostInvalid ? "" : undefined}>
            <FieldLabel htmlFor="ingredient-cost">
              {dictionary.form.cost.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="cost"
              render={({ field }) => (
                <CurrencyInput
                  id="ingredient-cost"
                  currency={workspaceCurrency}
                  minorUnits={workspaceMinorUnits}
                  allowNegative={false}
                  aria-invalid={isCostInvalid}
                  disabled={mutation.isPending}
                  value={field.value}
                  onValueChange={(values) => field.onChange(values.value)}
                />
              )}
            />
            {isCostInvalid ? (
              <FieldError errors={[form.formState.errors.cost]} />
            ) : null}
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="ingredient-supplier">
            {dictionary.form.supplier.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="supplierId"
            render={({ field }) => (
              <Select
                items={[
                  { value: "", label: dictionary.form.supplier.none },
                  ...supplierItems,
                ]}
                value={field.value}
                onValueChange={(value) => field.onChange(value ?? "")}
                disabled={mutation.isPending || suppliersQuery.isPending}
              >
                <SelectTrigger
                  id="ingredient-supplier"
                  aria-label={dictionary.form.supplier.label}
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">{dictionary.form.supplier.none}</SelectItem>
                  {supplierItems.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        {isCreateMode ? (
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="ingredient-close-after-save">
                {dictionary.form.closeAfterSave.label}
              </FieldLabel>
              <Switch
                id="ingredient-close-after-save"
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

export type { IngredientFormProps };
export { IngredientForm };
