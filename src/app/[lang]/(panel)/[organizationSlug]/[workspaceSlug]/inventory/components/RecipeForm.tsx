"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { cn } from "@/lib/utils";
import { formatTemplate } from "@/lib/format-template";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import {
  createRecipeFormSchema,
} from "../schemas/inventory-recipe-schema";
import type {
  RecipeDetail,
  RecipeFormValues,
} from "../schemas/inventory-recipe-schema";
import {
  INVENTORY_RECIPES_PATH,
  createRecipe,
  getCreateRecipeErrorStatus,
  getUpdateRecipeErrorStatus,
  updateRecipe,
} from "../services/inventory-recipe-service";
import {
  CATALOG_ITEMS_PATH,
  getItemVariants,
  getItemVariantsPath,
  getMenuItems,
} from "../../menu/services/catalog-item-service";
import {
  INVENTORY_INGREDIENTS_PATH,
  getIngredients,
} from "../services/inventory-ingredient-service";
import {
  INVENTORY_CONVERSIONS_PATH,
  getConversions,
} from "../services/inventory-conversion-service";

type RecipeFormProps = {
  /**
   * The recipe version to revise, or `null` to create a new one. The
   * revision inserts the next version of the addressed scope — the form
   * prefills the addressed version's values; the item is fixed (the engine
   * resolves it from the addressed row) while the variant scope can move.
   */
  recipe: RecipeDetail | null;
  dictionary: InventoryDictionary["recipes"];
  onSuccess?: (recipe: RecipeDetail) => void;
  /**
   * Rendered at the inline start of the footer, before the submit button —
   * the host dialog's secondary affordance (e.g. the history button).
   */
  footerLeading?: React.ReactNode;
  /**
   * When hosted in the dialog the form fills the dialog height: the fields
   * scroll and the submit button stays pinned in a sticky footer.
   */
} & React.ComponentProps<"form">;

/** The engine's items read is page-based; the select reads one full page. */
const RECIPE_ITEM_PAGE_LIMIT = 100;

function toFormValues(recipe: RecipeDetail | null): RecipeFormValues {
  return {
    menuItemId: recipe?.menuItemId ?? "",
    variantId: recipe?.variantId ?? "",
    yieldQty: recipe ? String(recipe.yieldQty) : "",
    ingredients: recipe
      ? recipe.lines.map((line) => ({
          ingredientId: line.ingredientId,
          quantity: String(line.quantity),
          unit: line.unit,
          wastePercent: line.wastePercent === 0 ? "" : String(line.wastePercent),
        }))
      : [{ ingredientId: "", quantity: "", unit: "", wastePercent: "" }],
  };
}

/** An empty prep loss means "no loss" and is omitted from the body. */
function toLineBody(values: RecipeFormValues["ingredients"][number]) {
  return {
    ingredientId: values.ingredientId,
    quantity: Number(values.quantity.trim()),
    unit: values.unit.trim(),
    ...(values.wastePercent.trim() === ""
      ? {}
      : { wastePercent: Number(values.wastePercent.trim()) }),
  };
}

function toCreateBody(values: RecipeFormValues) {
  return {
    menuItemId: values.menuItemId,
    variantId: values.variantId === "" ? null : values.variantId,
    yieldQty: Number(values.yieldQty.trim()),
    ingredients: values.ingredients.map(toLineBody),
  };
}

/**
 * The revision body: the item is fixed (the engine resolves it from the
 * addressed row), so the variant scope, the yield and the lines are sent —
 * each always explicit, matching the addressed version the form prefilled.
 */
function toUpdateBody(values: RecipeFormValues) {
  return {
    yieldQty: Number(values.yieldQty.trim()),
    variantId: values.variantId === "" ? null : values.variantId,
    ingredients: values.ingredients.map(toLineBody),
  };
}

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

function RecipeForm({
  recipe,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: RecipeFormProps) {
  const queryClient = useQueryClient();
  const isReviseMode = recipe !== null;

  const schema = useMemo(
    () => createRecipeFormSchema(dictionary.form.messages),
    [dictionary],
  );

  const form = useForm<RecipeFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(recipe),
    resetOptions: { keepDirtyValues: true },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "ingredients",
  });

  // Create mode only: when off, a successful save clears the selects and
  // lines so recipes can be entered back to back.
  const [closeAfterSave, setCloseAfterSave] = useState(true);

  const itemsQuery = useQuery({
    queryKey: [CATALOG_ITEMS_PATH, { limit: RECIPE_ITEM_PAGE_LIMIT }],
    queryFn: () => getMenuItems({ limit: RECIPE_ITEM_PAGE_LIMIT }),
  });

  const ingredientsQuery = useQuery({
    queryKey: [INVENTORY_INGREDIENTS_PATH],
    queryFn: getIngredients,
  });

  const conversionsQuery = useQuery({
    queryKey: [INVENTORY_CONVERSIONS_PATH],
    queryFn: getConversions,
  });

  const items = itemsQuery.data?.items ?? null;
  const ingredients = ingredientsQuery.data?.ingredients ?? null;
  const conversions = conversionsQuery.data?.conversions ?? null;

  // The variant select reads the picked item's variants; in revise mode
  // the item is the recipe's own, so the scope's variant name resolves
  // from the same cache entry.
  const watchedMenuItemId = useWatch({
    control: form.control,
    name: "menuItemId",
  });
  const variantsQuery = useQuery({
    queryKey: [getItemVariantsPath(watchedMenuItemId)],
    queryFn: () => getItemVariants(watchedMenuItemId),
    enabled: watchedMenuItemId !== "",
  });
  const variants = variantsQuery.data?.variants ?? null;

  const mutation = useMutation({
    mutationFn: (values: RecipeFormValues) =>
      isReviseMode
        ? updateRecipe(recipe.id, toUpdateBody(values))
        : createRecipe(toCreateBody(values)),
    onSuccess: (data) => {
      if (!data.recipe) {
        queryClient.invalidateQueries({ queryKey: [INVENTORY_RECIPES_PATH] });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      // The scope's history queries are keyed per item; a prefix sweep
      // catches them all.
      queryClient.invalidateQueries({ queryKey: [INVENTORY_RECIPES_PATH] });

      if (isReviseMode) {
        toast.success(
          formatTemplate(dictionary.toasts.revised, {
            version: String(data.recipe.version),
          })
        );
      } else {
        toast.success(dictionary.toasts.created);
      }

      // "Close after save" off in create mode: keep the dialog open for
      // the next recipe — clear the selects and the lines.
      if (!isReviseMode && !closeAfterSave) {
        form.reset(
          toFormValues(null),
          // keepFieldsRef preserves the field registrations (setFocus reads
          // them) and keepDefaultValues makes the cleared state the new
          // pristine baseline, so the submit button re-disables until the
          // next recipe is typed.
          {
            keepFieldsRef: true,
            keepDefaultValues: true,
            keepDirty: false,
            keepDirtyValues: false,
          }
        );

        return;
      }

      onSuccess?.(data.recipe);
    },
    onError: (error) => {
      const status = isReviseMode
        ? getUpdateRecipeErrorStatus(error)
        : getCreateRecipeErrorStatus(error);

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

  const errors = form.formState.errors;
  const isYieldInvalid = errors.yieldQty !== undefined;
  const isMenuItemInvalid = errors.menuItemId !== undefined;
  const isDirty = form.formState.isDirty;

  const itemItems = useMemo(
    () =>
      (items ?? []).map((item) => ({
        value: item.id,
        label: item.isActive
          ? item.name
          : `${item.name} (${dictionary.list.archivedItemLabel})`,
      })),
    [items, dictionary.list.archivedItemLabel],
  );

  const variantItems = useMemo(
    () => [
      { value: "", label: dictionary.form.variant.all },
      ...(variants ?? []).map((variant) => ({
        value: variant.id,
        label: variant.name,
      })),
    ],
    [variants, dictionary.form.variant.all],
  );

  const ingredientItems = useMemo(
    () =>
      (ingredients ?? []).map((ingredient) => ({
        value: ingredient.id,
        label: ingredient.isActive
          ? ingredient.name
          : `${ingredient.name} (${dictionary.list.archivedIngredientLabel})`,
      })),
    [ingredients, dictionary.list.archivedIngredientLabel],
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
        <Field data-invalid={isMenuItemInvalid ? "" : undefined}>
          <FieldLabel htmlFor="recipe-menu-item">
            {dictionary.form.menuItem.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="menuItemId"
            render={({ field }) => (
              <Select
                items={itemItems}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value ?? "");

                  // A new item resets the variant scope back to the
                  // item-wide recipe.
                  form.setValue("variantId", "");
                }}
                disabled={
                  mutation.isPending ||
                  itemsQuery.isPending ||
                  isReviseMode
                }
              >
                <SelectTrigger
                  id="recipe-menu-item"
                  aria-label={dictionary.form.menuItem.label}
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {itemItems.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {isMenuItemInvalid ? (
            <FieldError errors={[errors.menuItemId]} />
          ) : null}
        </Field>
        <div className="grid gap-4 lg:grid-cols-2">
          <Controller
            control={form.control}
            name="variantId"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="recipe-variant">
                  {dictionary.form.variant.label}
                </FieldLabel>
                <Select
                  items={variantItems}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value ?? "")}
                  disabled={
                    mutation.isPending ||
                    watchedMenuItemId === "" ||
                    variantsQuery.isPending
                  }
                >
                  <SelectTrigger
                    id="recipe-variant"
                    aria-label={dictionary.form.variant.label}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {variantItems.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
          <Field data-invalid={isYieldInvalid ? "" : undefined}>
            <FieldLabel htmlFor="recipe-yield-qty">
              {dictionary.form.yield.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="yieldQty"
              render={({ field }) => (
                <Input
                  id="recipe-yield-qty"
                  type="text"
                  inputMode="decimal"
                  className="tabular-nums"
                  aria-invalid={isYieldInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isYieldInvalid ? (
              <FieldError errors={[errors.yieldQty]} />
            ) : (
              <FieldDescription>{dictionary.form.yield.hint}</FieldDescription>
            )}
          </Field>
        </div>
        <Field>
          <div className="flex items-center gap-2">
            <FieldLabel>{dictionary.form.ingredients.label}</FieldLabel>
            <Badge variant="secondary" className="tabular-nums">
              {fields.length}
            </Badge>
          </div>
          <div className="flex flex-col gap-3">
            {fields.map((field, index) => {
              const lineError = errors.ingredients?.[index];
              return (
                <div
                  key={field.id}
                  className="flex flex-col gap-2 rounded-md border bg-muted p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-muted-foreground tabular-nums">
                      {index + 1}
                    </span>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon-sm"
                            aria-label={dictionary.form.ingredients.line.remove}
                            disabled={mutation.isPending}
                            onClick={() => remove(index)}
                          />
                        }
                      >
                        <Trash2Icon />
                      </TooltipTrigger>
                      <TooltipContent>
                        {dictionary.form.ingredients.line.remove}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field data-invalid={lineError?.ingredientId ? "" : undefined}>
                      <FieldLabel htmlFor={`recipe-line-${index}-ingredient`}>
                        {dictionary.form.ingredients.line.ingredient}
                      </FieldLabel>
                      <Controller
                        control={form.control}
                        name={`ingredients.${index}.ingredientId` as const}
                        render={({ field: lineField }) => (
                          <Select
                            items={ingredientItems}
                            value={lineField.value}
                            onValueChange={(value) => {
                              lineField.onChange(value ?? "");

                              // Prefill the line's unit with the picked
                              // ingredient's base unit — the base unit is
                              // always convertible.
                              const ingredient = ingredients?.find(
                                (candidate) => candidate.id === value
                              );

                              if (ingredient) {
                                form.setValue(
                                  `ingredients.${index}.unit`,
                                  ingredient.baseUnit
                                );
                              }
                            }}
                            disabled={mutation.isPending}
                          >
                            <SelectTrigger
                              id={`recipe-line-${index}-ingredient`}
                              aria-label={
                                dictionary.form.ingredients.line.ingredient
                              }
                              className="w-full bg-background"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ingredientItems.map((option) => (
                                <SelectItem
                                  key={option.value}
                                  value={option.value}
                                >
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
                      <FieldLabel htmlFor={`recipe-line-${index}-unit`}>
                        {dictionary.form.ingredients.line.unit}
                      </FieldLabel>
                      <Controller
                        control={form.control}
                        name={`ingredients.${index}.unit` as const}
                        render={({ field: lineField }) => {
                          // The unit options follow the line's ingredient:
                          // its base unit plus every declared conversion
                          // unit toward it. Read non-reactively at render —
                          // the ingredient Controller's change commits the
                          // unit and re-renders this field.
                          const lineIngredient = ingredients?.find(
                            (candidate) =>
                              candidate.id ===
                              form.getValues(
                                `ingredients.${index}.ingredientId`
                              )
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
                              disabled={
                                mutation.isPending || lineUnitOptions.length === 0
                              }
                            >
                              <SelectTrigger
                                id={`recipe-line-${index}-unit`}
                                aria-label={dictionary.form.ingredients.line.unit}
                                className="w-full bg-background"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {lineUnitOptions.map((option) => (
                                  <SelectItem
                                    key={option.value}
                                    value={option.value}
                                  >
                                    {option.value}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          );
                        }}
                      />
                      {lineError?.unit ? (
                        <FieldError errors={[lineError.unit]} />
                      ) : (
                        <FieldDescription>
                          {dictionary.form.unitHint}
                        </FieldDescription>
                      )}
                    </Field>
                    <Field data-invalid={lineError?.quantity ? "" : undefined}>
                      <FieldLabel htmlFor={`recipe-line-${index}-quantity`}>
                        {dictionary.form.ingredients.line.quantity}
                      </FieldLabel>
                      <Controller
                        control={form.control}
                        name={`ingredients.${index}.quantity` as const}
                        render={({ field: lineField }) => (
                          <Input
                            id={`recipe-line-${index}-quantity`}
                            type="text"
                            inputMode="decimal"
                            className="tabular-nums bg-background"
                            aria-invalid={lineError?.quantity !== undefined}
                            disabled={mutation.isPending}
                            {...lineField}
                          />
                        )}
                      />
                      {lineError?.quantity ? (
                        <FieldError errors={[lineError.quantity]} />
                      ) : null}
                    </Field>
                    <Field data-invalid={lineError?.wastePercent ? "" : undefined}>
                      <FieldLabel htmlFor={`recipe-line-${index}-waste`}>
                        {dictionary.form.ingredients.line.wastePercent}
                      </FieldLabel>
                      <Controller
                        control={form.control}
                        name={`ingredients.${index}.wastePercent` as const}
                        render={({ field: lineField }) => (
                          <Input
                            id={`recipe-line-${index}-waste`}
                            type="text"
                            inputMode="numeric"
                            className="tabular-nums bg-background"
                            aria-invalid={lineError?.wastePercent !== undefined}
                            disabled={mutation.isPending}
                            {...lineField}
                          />
                        )}
                      />
                      {lineError?.wastePercent ? (
                        <FieldError errors={[lineError.wastePercent]} />
                      ) : null}
                    </Field>
                  </div>
                </div>
              );
            })}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={mutation.isPending}
              onClick={() =>
                append({ ingredientId: "", quantity: "", unit: "", wastePercent: "" })
              }
            >
              <PlusIcon />
              {dictionary.form.ingredients.add}
            </Button>
            {errors.ingredients?.message || errors.ingredients?.root?.message ? (
              <FieldError
                errors={[
                  errors.ingredients?.message
                    ? { message: errors.ingredients.message }
                    : { message: errors.ingredients.root!.message },
                ]}
              />
            ) : null}
          </div>
        </Field>
        {isReviseMode ? (
          <FieldDescription>{dictionary.form.revisionHint}</FieldDescription>
        ) : (
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="recipe-close-after-save">
                {dictionary.form.closeAfterSave.label}
              </FieldLabel>
              <Switch
                id="recipe-close-after-save"
                checked={closeAfterSave}
                onCheckedChange={(checked) => setCloseAfterSave(checked)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {dictionary.form.closeAfterSave.description}
            </p>
          </Field>
        )}
      </FieldGroup>
      <DialogFooter className="shrink-0 border-t p-2">
        {footerLeading ? <div className="me-auto">{footerLeading}</div> : null}
        <Button
          type="submit"
          className="sm:min-w-32"
          disabled={mutation.isPending || !isDirty}
        >
          {mutation.isPending ? <Spinner /> : null}
          {isReviseMode
            ? dictionary.form.submitLabel.edit
            : dictionary.form.submitLabel.create}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type { RecipeFormProps };
export { RecipeForm };
