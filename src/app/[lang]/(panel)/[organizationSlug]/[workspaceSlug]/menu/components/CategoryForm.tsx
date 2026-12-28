"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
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
import { Textarea } from "@/components/ui/textarea";

import {
  createCategoryFormSchema,
} from "../schemas/catalog-category-schema";
import type { CatalogCategory, CategoryFormValues } from "../schemas/catalog-category-schema";
import {
  CATALOG_CATEGORIES_PATH,
  createCategory,
  getCreateCategoryErrorStatus,
  getUpdateCategoryErrorStatus,
  updateCategory,
} from "../services/catalog-category-service";

type CategoryFormProps = {
  /** The category to edit, or `null` to create a new one. */
  category: CatalogCategory | null;
  dictionary: MenuDictionary["categories"];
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

function toFormValues(category: CatalogCategory | null): CategoryFormValues {
  return {
    name: category?.name ?? "",
    description: category?.description ?? "",
  };
}

/** An empty description means "cleared" and is sent as `null` to the engine. */
function toBody(values: CategoryFormValues) {
  return {
    name: values.name,
    description: values.description ? values.description : null,
  };
}

function CategoryForm({
  category,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: CategoryFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = category === null;

  const schema = useMemo(
    () => createCategoryFormSchema(dictionary.form.messages),
    [dictionary],
  );

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(category),
    resetOptions: { keepDirtyValues: true },
  });

  // Create mode only: when off, a successful save clears the name and
  // description and refocuses the name field so categories can be entered
  // back to back.
  const [closeAfterSave, setCloseAfterSave] = useState(true);

  const mutation = useMutation({
    mutationFn: (values: CategoryFormValues) =>
      isCreateMode ? createCategory(toBody(values)) : updateCategory(category.id, toBody(values)),
    onSuccess: async (data) => {
      if (!data.category) {
        queryClient.invalidateQueries({ queryKey: [CATALOG_CATEGORIES_PATH] });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [CATALOG_CATEGORIES_PATH] });

      toast.success(isCreateMode ? dictionary.toasts.created : dictionary.toasts.updated);

      // "Close after save" off in create mode: keep the dialog open for the
      // next category — clear name and description, focus the name.
      if (isCreateMode && !closeAfterSave) {
        form.reset(
          { name: "", description: "" },
          // keepFieldsRef preserves the field registrations (setFocus reads
          // them) and keepDefaultValues makes the cleared state the new
          // pristine baseline, so the submit button re-disables until the
          // next category is typed.
          { keepFieldsRef: true, keepDefaultValues: true, keepDirty: false, keepDirtyValues: false }
        );
        form.setFocus("name", { shouldSelect: true });

        return;
      }

      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateCategoryErrorStatus(error)
        : getUpdateCategoryErrorStatus(error);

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
  const isDescriptionInvalid = form.formState.errors.description !== undefined;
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
          <FieldLabel htmlFor="category-name">{dictionary.form.name.label}</FieldLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                id="category-name"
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
        <Field data-invalid={isDescriptionInvalid ? "" : undefined}>
          <FieldLabel htmlFor="category-description">
            {dictionary.form.description.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="description"
            render={({ field }) => (
              <Textarea
                id="category-description"
                placeholder={dictionary.form.description.placeholder}
                aria-invalid={isDescriptionInvalid}
                disabled={mutation.isPending}
                rows={3}
                {...field}
              />
            )}
          />
          {isDescriptionInvalid ? (
            <FieldError errors={[form.formState.errors.description]} />
          ) : null}
        </Field>
        {isCreateMode ? (
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="category-close-after-save">
                {dictionary.form.closeAfterSave.label}
              </FieldLabel>
              <Switch
                id="category-close-after-save"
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

export type { CategoryFormProps };
export { CategoryForm };
