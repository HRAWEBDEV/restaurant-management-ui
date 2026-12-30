"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { format, parseISO } from "date-fns";
import { CalendarIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { cn } from "@/lib/utils";
import { useDateFns } from "@/hooks/use-date-fns";
import { useCalendarProps } from "@/hooks/use-calendar-props";
import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import {
  minorUnitsToInputString,
  parseMinorUnits,
} from "@/lib/format-money";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { CurrencyInput } from "@/components/currency-input";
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
  PurchaseOrderDetail,
  PurchaseOrderFormMessages,
  PurchaseOrderFormValues,
} from "../schemas/inventory-purchase-order-schema";
import {
  INVENTORY_PURCHASE_ORDERS_PATH,
  createPurchaseOrder,
  getCreatePurchaseOrderErrorStatus,
  getPurchaseOrderPath,
  getUpdatePurchaseOrderErrorStatus,
  updatePurchaseOrder,
} from "../services/inventory-purchase-order-service";

type PurchaseOrderFormMode = "create" | "edit" | "view";

type PurchaseOrderFormProps = {
  dictionary: InventoryDictionary["purchaseOrders"];
  /**
   * `create` (default) builds a new draft; `edit` patches a draft order's
   * header fields and replaces its lines; `view` renders the exact same
   * shape with every input locked and no submit.
   */
  mode?: PurchaseOrderFormMode;
  /** The order the edit PATCH addresses (edit mode only). */
  purchaseOrderId?: string;
  /**
   * The by-id read that hydrates the edit/view form. The dialog gates the
   * form on it, so it is always present by the time the form mounts.
   */
  detail?: PurchaseOrderDetail | null;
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

const EMPTY_FORM_VALUES: PurchaseOrderFormValues = {
  supplierId: "",
  expectedAt: "",
  reference: "",
  lines: [{ ...EMPTY_LINE }],
};

/**
 * Hydrates the edit/view form from the by-id read. The expected date
 * round-trips through plain `date-fns` in local time (the stored instant is
 * a local midnight, and slicing the ISO string would read the UTC date);
 * the per-line cost comes back into an input string through
 * `minorUnitsToInputString`.
 */
function toFormValues(
  detail: PurchaseOrderDetail,
  minorUnits: number
): PurchaseOrderFormValues {
  return {
    supplierId: detail.supplierId,
    expectedAt: detail.expectedAt
      ? format(parseISO(detail.expectedAt), "yyyy-MM-dd")
      : "",
    reference: detail.reference ?? "",
    lines: detail.lines.map((line) => ({
      ingredientId: line.ingredientId,
      quantity: String(line.quantity),
      unit: line.unit,
      unitCost: minorUnitsToInputString(line.unitCost, minorUnits),
    })),
  };
}

/**
 * The purchase order form shared by all three dialog modes. `create`
 * offers only active suppliers (deactivated suppliers are not selectable on
 * new orders — the deactivate dialog states exactly that); `edit`/`view`
 * offer every supplier so a deactivated one on an existing order still
 * resolves. Line units follow the picked ingredient: its base unit plus
 * every declared conversion toward it, and the per-line cost parses into
 * integer minor units of the workspace currency.
 */
function PurchaseOrderForm({
  dictionary,
  mode = "create",
  purchaseOrderId,
  detail = null,
  onSuccess,
  className,
  ...props
}: PurchaseOrderFormProps) {
  const queryClient = useQueryClient();
  const formDictionary = dictionary.form;
  const { activeWorkspace } = useActiveWorkspace();
  // The body's costs are integer minor units; the fallback only covers the
  // instant before the workspace context resolves.
  const minorUnits = activeWorkspace?.minorUnits ?? 2;
  const currency = activeWorkspace?.currency ?? "";
  const isView = mode === "view";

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
    defaultValues: detail ? toFormValues(detail, minorUnits) : EMPTY_FORM_VALUES,
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "lines",
  });

  const suppliersQuery = useQuery({
    queryKey: [INVENTORY_SUPPLIERS_PATH],
    queryFn: getSuppliers,
  });

  // Only active suppliers are selectable on new orders; an existing order
  // may carry a deactivated one, so edit/view keep them selectable.
  const selectableSuppliers = React.useMemo(() => {
    const suppliers = suppliersQuery.data?.suppliers ?? [];

    return mode === "create"
      ? suppliers.filter((supplier) => supplier.isActive)
      : suppliers;
  }, [suppliersQuery.data, mode]);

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

      // Edit always sends the lines: the engine replaces the set wholesale
      // and treats an unchanged set as a no-change patch (no audit row).
      return mode === "edit" && purchaseOrderId
        ? updatePurchaseOrder(purchaseOrderId, body)
        : createPurchaseOrder(body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [INVENTORY_PURCHASE_ORDERS_PATH],
      });

      if (mode === "edit" && purchaseOrderId) {
        queryClient.invalidateQueries({
          queryKey: [getPurchaseOrderPath(purchaseOrderId)],
        });

        toast.success(dictionary.toasts.updated);
      } else {
        toast.success(dictionary.toasts.created);
      }

      onSuccess?.();
    },
    onError: (error) => {
      const status =
        mode === "edit"
          ? getUpdatePurchaseOrderErrorStatus(error)
          : getCreatePurchaseOrderErrorStatus(error);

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
      selectableSuppliers.map((supplier) => ({
        value: supplier.id,
        label: supplier.isActive
          ? supplier.name
          : `${supplier.name} (${dictionary.archivedLabel})`,
      })),
    [selectableSuppliers, dictionary.archivedLabel]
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
                  disabled={isView || mutation.isPending || suppliersQuery.isPending}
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
            disabled={isView || mutation.isPending}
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
                disabled={isView || mutation.isPending}
                {...field}
              />
            )}
          />
          {isReferenceInvalid ? (
            <FieldError errors={[form.formState.errors.reference]} />
          ) : null}
        </Field>
        <Field data-invalid={linesError?.root ? "" : undefined}>
          <FieldLabel>
            {formDictionary.lines.label}
            <Badge variant="secondary">{fields.length}</Badge>
          </FieldLabel>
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
                isLocked={isView}
                isPending={mutation.isPending}
                currency={currency}
                minorUnits={minorUnits}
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
          {!isView ? (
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
          ) : null}
        </Field>
      </FieldGroup>
      {mode !== "view" ? (
        <DialogFooter className="shrink-0 border-t p-2">
          <Button
            type="submit"
            className="sm:min-w-32"
            disabled={mutation.isPending || !isDirty}
          >
            {mutation.isPending ? <Spinner /> : null}
            {mode === "edit"
              ? formDictionary.submitEditLabel
              : formDictionary.submitLabel}
          </Button>
        </DialogFooter>
      ) : null}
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
                  captionLayout="dropdown"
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
  isLocked,
  isPending,
  currency,
  minorUnits,
  onRemove,
}: {
  form: ReturnType<typeof useForm<PurchaseOrderFormValues>>;
  index: number;
  ingredientItems: Array<{ value: string; label: string }>;
  ingredients: Array<{ id: string; baseUnit: string }> | null;
  conversions: Array<{ fromUnit: string; toUnit: string }> | null;
  dictionary: InventoryDictionary["purchaseOrders"]["form"];
  /** View mode: every control is locked and the remove button is hidden. */
  isLocked: boolean;
  isPending: boolean;
  /** The workspace currency shown inside the cost input. */
  currency: string;
  /** The currency's minor-unit exponent; caps the cost input's decimals. */
  minorUnits: number;
  onRemove: () => void;
}) {
  const lineError = form.formState.errors.lines?.[index];

  return (
    <div
      className={cn(
        "relative rounded-md border bg-muted p-3",
        !isLocked && "pe-10"
      )}
    >
      {!isLocked ? (
        <div className="absolute end-2 top-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="destructive"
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
      ) : null}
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
                disabled={isLocked || isPending}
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
                  disabled={isLocked || isPending || lineUnitOptions.length === 0}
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
                className="tabular-nums bg-background"
                aria-invalid={Boolean(lineError?.quantity)}
                disabled={isLocked || isPending}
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
              <CurrencyInput
                id={`purchase-order-line-${index}-unit-cost`}
                currency={currency}
                minorUnits={minorUnits}
                allowNegative={false}
                className="tabular-nums bg-background"
                aria-invalid={Boolean(lineError?.unitCost)}
                disabled={isLocked || isPending}
                value={field.value}
                onValueChange={(values) => field.onChange(values.value)}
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
 * The purchase order form, shared by the create/edit/view dialog modes —
 * `create` builds a draft, `edit` patches one, `view` locks every input.
 */
export { PurchaseOrderForm };
export type { PurchaseOrderFormMode, PurchaseOrderFormProps };
