"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { format } from "date-fns";
import { CalendarIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { cn } from "@/lib/utils";
import { useDateFns } from "@/hooks/use-date-fns";
import { useCalendarProps } from "@/hooks/use-calendar-props";
import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { parseMinorUnits } from "@/lib/format-money";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { INVENTORY_INGREDIENTS_PATH, getIngredients } from "../services/inventory-ingredient-service";
import {
  INVENTORY_CONVERSIONS_PATH,
  getConversions,
} from "../services/inventory-conversion-service";
import {
  INVENTORY_SUPPLIERS_PATH,
  getSuppliers,
} from "../services/inventory-supplier-service";
import {
  createPurchaseOrderFormSchema,
} from "../schemas/inventory-purchase-order-schema";
import type {
  PurchaseOrderFormMessages,
  PurchaseOrderFormValues,
} from "../schemas/inventory-purchase-order-schema";
import {
  INVENTORY_PURCHASE_ORDERS_PATH,
  createPurchaseOrder,
  getCreatePurchaseOrderErrorStatus,
} from "../services/inventory-purchase-order-service";

type PurchaseOrderFormProps = {
  dictionary: InventoryDictionary["purchaseOrders"];
  onSuccess?: () => void;
  /**
   * When hosted in the dialog the form fills the dialog height: the fields
   * scroll and the submit button stays pinned in a sticky footer.
   */
} & React.ComponentProps<"form">;

/**
 * Units a line can carry for its ingredient: the base unit itself plus
 * every unit the workspace declared a conversion for toward it (the
 * engine rejects any other unit with 409). Unknown pairs are never
 * silently assumed.
 */
function getLineUnitOptions(
  ingredient: { baseUnit: string } | undefined,
  conversions: Array<{ fromUnit: string; toUnit: string }> | null
): Array<{ value: string; label: string }> {
  if (!ingredient) return [];

  const units = new Set<string>([ingredient.baseUnit]);

  for (const conversion of conversions ?? []) {
    if (conversion.toUnit === ingredient.baseUnit) {
      units.add(conversion.fromUnit);
    }
  }

  return [...units].map((unit) => ({ value: unit, label: unit }));
}

const EMPTY_LINE: PurchaseOrderFormValues["lines"][number] = {
  ingredientId: "",
  quantity: "",
  unit: "",
  unitCost: "",
};

/**
 * The create-only purchase order form — the engine has no update route, so
 * the order is fixed once created. The supplier select reads the shared
 * suppliers cache; only active suppliers are offered (deactivated suppliers
 * are not selectable on new orders). Line units follow the picked
 * ingredient: its base unit plus every declared conversion toward it, and
 * the per-line cost parses into integer minor units of the workspace
 * currency.
 */
function PurchaseOrderForm({
  dictionary,
  onSuccess,
  className,
  ...props
}: PurchaseOrderFormProps) {
  const queryClient = useQueryClient();
  const formDictionary = dictionary.form;
  const { activeWorkspace } = useActiveWorkspace();
  // The create body's costs are integer minor units; the fallback only
  // covers the instant before the workspace context resolves.
  const minorUnits = activeWorkspace?.minorUnits ?? 2;

  const schema = React.useMemo(
    () =>
      createPurchaseOrderFormSchema(
        formDictionary.messages as PurchaseOrderFormMessages,
        minorUnits
      ),
    [formDictionary, minorUnits],
  );

  const form = useForm<PurchaseOrderFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      supplierId: "",
      expectedAt: "",
      reference: "",
      lines: [{ ...EMPTY_LINE }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "lines",
  });

  const suppliersQuery = useQuery({
    queryKey: [INVENTORY_SUPPLIERS_PATH],
    queryFn: getSuppliers,
  });

  // Deactivated suppliers are not selectable on new orders — the
  // deactivate dialog states exactly that.
  const suppliers = (suppliersQuery.data?.suppliers ?? []).filter(
    (supplier) => supplier.isActive
  );

  const ingredientsQuery = useQuery({
    queryKey: [INVENTORY_INGREDIENTS_PATH],
    queryFn: getIngredients,
  });

  const ingredients = ingredientsQuery.data?.ingredients ?? null;

  const conversionsQuery = useQuery({
    queryKey: [INVENTORY_CONVERSIONS_PATH],
    queryFn: getConversions,
  });

  const conversions = conversionsQuery.data?.conversions ?? null;

  const mutation = useMutation({
    mutationFn: (values: PurchaseOrderFormValues) => {
      const body = {
        supplierId: values.supplierId,
        expectedAt:
          values.expectedAt === ""
            ? null
            : // Plain date-fns for the ISO value — the jalali formatters
              // would emit jalali years into engine-bound values.
              new Date(`${values.expectedAt}T00:00:00`).toISOString(),
        reference: values.reference.trim() === "" ? null : values.reference.trim(),
        lines: values.lines.map((line) => ({
          ingredientId: line.ingredientId,
          quantity: Number(line.quantity),
          unit: line.unit.trim(),
          // The schema guarantees the string parses.
          unitCost: parseMinorUnits(line.unitCost, minorUnits) ?? 0,
        })),
      };

      return createPurchaseOrder(body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [INVENTORY_PURCHASE_ORDERS_PATH],
      });

      toast.success(dictionary.toasts.created);

      onSuccess?.();
    },
    onError: (error) => {
      const status = getCreatePurchaseOrderErrorStatus(error);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.conflict);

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

  const isSupplierInvalid = form.formState.errors.supplierId !== undefined;
  const isReferenceInvalid = form.formState.errors.reference !== undefined;
  const linesError = form.formState.errors.lines;
  const isDirty = form.formState.isDirty;

  const supplierItems = React.useMemo(
    () =>
      suppliers.map((supplier) => ({
        value: supplier.id,
        label: supplier.name,
      })),
    [suppliers]
  );

  const ingredientItems = React.useMemo(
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={isSupplierInvalid ? "" : undefined}>
            <FieldLabel htmlFor="purchase-order-supplier">
              {formDictionary.supplier.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="supplierId"
              render={({ field }) => (
                <Select
                  items={supplierItems}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value ?? "")}
                  disabled={mutation.isPending || suppliersQuery.isPending}
                >
                  <SelectTrigger
                    id="purchase-order-supplier"
                    aria-label={formDictionary.supplier.label}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {supplierItems.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {isSupplierInvalid ? (
              <FieldError errors={[form.formState.errors.supplierId]} />
            ) : null}
          </Field>
          <ExpectedAtField
            control={form.control}
            label={formDictionary.expectedAt.label}
            placeholder={formDictionary.expectedAt.placeholder}
            clearLabel={formDictionary.expectedAt.clear}
            disabled={mutation.isPending}
          />
        </div>
        <Field data-invalid={isReferenceInvalid ? "" : undefined}>
          <FieldLabel htmlFor="purchase-order-reference">
            {formDictionary.reference.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="reference"
            render={({ field }) => (
              <Input
                id="purchase-order-reference"
                placeholder={formDictionary.reference.placeholder}
                maxLength={100}
                aria-invalid={isReferenceInvalid}
                disabled={mutation.isPending}
                {...field}
              />
            )}
          />
          {isReferenceInvalid ? (
            <FieldError errors={[form.formState.errors.reference]} />
          ) : null}
        </Field>
        <Field data-invalid={linesError?.root ? "" : undefined}>
          <FieldLabel>{formDictionary.lines.label}</FieldLabel>
          <div className="flex flex-col gap-3">
            {fields.map((field, index) => (
              <PurchaseOrderLineRow
                key={field.id}
                form={form}
                index={index}
                ingredientItems={ingredientItems}
                ingredients={ingredients}
                conversions={conversions}
                dictionary={formDictionary}
                isPending={mutation.isPending}
                onRemove={() => remove(index)}
              />
            ))}
          </div>
          {linesError?.root ? (
            <FieldError
              errors={[
                { message: String(linesError.root.message ?? "") },
              ]}
            />
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            disabled={mutation.isPending}
            onClick={() => append({ ...EMPTY_LINE })}
          >
            <PlusIcon />
            {formDictionary.lines.add}
          </Button>
        </Field>
      </FieldGroup>
      <DialogFooter className="shrink-0 border-t p-2">
        <Button
          type="submit"
          className="sm:min-w-32"
          disabled={mutation.isPending || !isDirty}
        >
          {mutation.isPending ? <Spinner /> : null}
          {formDictionary.submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * The expected-delivery date field. Optional — an empty value is sent as
 * `null`. Jalali popover calendar for `fa`; the ISO value round-trips
 * through plain `date-fns` (jalali formatters would emit jalali years into
 * engine-bound values).
 */
function ExpectedAtField({
  control,
  label,
  placeholder,
  clearLabel,
  disabled,
}: {
  control: ReturnType<typeof useForm<PurchaseOrderFormValues>>["control"];
  label: string;
  placeholder: string;
  clearLabel: string;
  disabled: boolean;
}) {
  const calendarProps = useCalendarProps();
  const dateFns = useDateFns();

  return (
    <Controller
      control={control}
      name="expectedAt"
      render={({ field, fieldState }) => {
        const value = field.value;
        const selected = value ? new Date(`${value}T00:00:00`) : undefined;

        return (
          <Field data-invalid={fieldState.error ? "" : undefined}>
            <FieldLabel htmlFor="purchase-order-expected-at">
              {label}
            </FieldLabel>
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    id="purchase-order-expected-at"
                    variant="outline"
                    aria-label={label}
                    aria-invalid={Boolean(fieldState.error)}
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
                  selected={selected}
                  onSelect={(date) => {
                    if (date) {
                      field.onChange(format(date, "yyyy-MM-dd"));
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
                onClick={() => field.onChange("")}
              >
                <XIcon />
                {clearLabel}
              </Button>
            ) : null}
            {fieldState.error ? (
              <FieldError errors={[fieldState.error]} />
            ) : null}
          </Field>
        );
      }}
    />
  );
}

/**
 * One order line: ingredient, ordered quantity, the unit the quantity is
 * expressed in (base unit or a declared conversion toward it) and the
 * per-unit cost in minor units.
 */
function PurchaseOrderLineRow({
  form,
  index,
  ingredientItems,
  ingredients,
  conversions,
  dictionary,
  isPending,
  onRemove,
}: {
  form: ReturnType<typeof useForm<PurchaseOrderFormValues>>;
  index: number;
  ingredientItems: Array<{ value: string; label: string }>;
  ingredients: Array<{ id: string; baseUnit: string }> | null;
  conversions: Array<{ fromUnit: string; toUnit: string }> | null;
  dictionary: InventoryDictionary["purchaseOrders"]["form"];
  isPending: boolean;
  onRemove: () => void;
}) {
  const lineError = form.formState.errors.lines?.[index];

  return (
    <div className="relative rounded-md border p-3 pe-10">
      <div className="absolute end-2 top-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={dictionary.lines.remove}
                disabled={isPending}
                onClick={onRemove}
              />
            }
          >
            <Trash2Icon />
          </TooltipTrigger>
          <TooltipContent>{dictionary.lines.remove}</TooltipContent>
        </Tooltip>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field data-invalid={lineError?.ingredientId ? "" : undefined}>
          <FieldLabel htmlFor={`purchase-order-line-${index}-ingredient`}>
            {dictionary.line.ingredient}
          </FieldLabel>
          <Controller
            control={form.control}
            name={`lines.${index}.ingredientId` as const}
            render={({ field: lineField }) => (
              <Select
                items={ingredientItems}
                value={lineField.value}
                onValueChange={(value) => {
                  lineField.onChange(value ?? "");

                  // Prefill the line's unit with the picked ingredient's
                  // base unit — the base unit is always convertible.
                  const ingredient = ingredients?.find(
                    (candidate) => candidate.id === value
                  );

                  if (ingredient) {
                    form.setValue(`lines.${index}.unit`, ingredient.baseUnit);
                  }
                }}
                disabled={isPending}
              >
                <SelectTrigger
                  id={`purchase-order-line-${index}-ingredient`}
                  aria-label={dictionary.line.ingredient}
                  className="w-full bg-background"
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
          {lineError?.ingredientId ? (
            <FieldError errors={[lineError.ingredientId]} />
          ) : null}
        </Field>
        <Field data-invalid={lineError?.unit ? "" : undefined}>
          <FieldLabel htmlFor={`purchase-order-line-${index}-unit`}>
            {dictionary.line.unit}
          </FieldLabel>
          <Controller
            control={form.control}
            name={`lines.${index}.unit` as const}
            render={({ field: lineField }) => {
              // The unit options follow the line's ingredient: its base
              // unit plus every declared conversion unit toward it. Read
              // non-reactively at render — the ingredient Controller's
              // change commits the unit and re-renders this field.
              const lineIngredient = ingredients?.find(
                (candidate) =>
                  candidate.id ===
                  form.getValues(`lines.${index}.ingredientId`)
              );
              const lineUnitOptions = getLineUnitOptions(
                lineIngredient,
                conversions
              );

              return (
                <Select
                  items={lineUnitOptions}
                  value={lineField.value}
                  onValueChange={(value) => lineField.onChange(value ?? "")}
                  disabled={isPending || lineUnitOptions.length === 0}
                >
                  <SelectTrigger
                    id={`purchase-order-line-${index}-unit`}
                    aria-label={dictionary.line.unit}
                    className="w-full bg-background"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {lineUnitOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              );
            }}
          />
          {lineError?.unit ? (
            <FieldError errors={[lineError.unit]} />
          ) : null}
        </Field>
        <Field data-invalid={lineError?.quantity ? "" : undefined}>
          <FieldLabel htmlFor={`purchase-order-line-${index}-quantity`}>
            {dictionary.line.quantity}
          </FieldLabel>
          <Controller
            control={form.control}
            name={`lines.${index}.quantity` as const}
            render={({ field }) => (
              <Input
                id={`purchase-order-line-${index}-quantity`}
                type="text"
                inputMode="decimal"
                className="tabular-nums"
                aria-invalid={Boolean(lineError?.quantity)}
                disabled={isPending}
                {...field}
              />
            )}
          />
          {lineError?.quantity ? (
            <FieldError errors={[lineError.quantity]} />
          ) : null}
        </Field>
        <Field data-invalid={lineError?.unitCost ? "" : undefined}>
          <FieldLabel htmlFor={`purchase-order-line-${index}-unit-cost`}>
            {dictionary.line.unitCost}
          </FieldLabel>
          <Controller
            control={form.control}
            name={`lines.${index}.unitCost` as const}
            render={({ field }) => (
              <Input
                id={`purchase-order-line-${index}-unit-cost`}
                type="text"
                inputMode="decimal"
                className="tabular-nums"
                aria-invalid={Boolean(lineError?.unitCost)}
                disabled={isPending}
                {...field}
              />
            )}
          />
          {lineError?.unitCost ? (
            <FieldError errors={[lineError.unitCost]} />
          ) : (
            <FieldDescription>{dictionary.unitCostHint}</FieldDescription>
          )}
        </Field>
      </div>
    </div>
  );
}

/**
 * The create-only purchase order form — the engine has no update route, so
 * an order is fixed at creation and only moves through its lifecycle
 * transitions.
 */
export { PurchaseOrderForm };
export type { PurchaseOrderFormProps };
