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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

import { createModifierGroupFormSchema } from "../schemas/catalog-modifier-schema";
import type {
  CatalogModifierGroup,
  ModifierGroupFormValues,
} from "../schemas/catalog-modifier-schema";
import {
  CATALOG_MODIFIER_GROUPS_PATH,
  createModifierGroup,
  getCreateModifierGroupErrorStatus,
  getUpdateModifierGroupErrorStatus,
  updateModifierGroup,
} from "../services/catalog-modifier-service";

type ModifierGroupFormProps = {
  /** The group to edit, or `null` to create a new one. */
  group: CatalogModifierGroup | null;
  dictionary: MenuDictionary["modifierGroups"];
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

/** Empty `minSelects` means 0 (optional), empty `maxSelects` means unlimited. */
function toFormValues(group: CatalogModifierGroup | null): ModifierGroupFormValues {
  return {
    name: group?.name ?? "",
    minSelects: group ? String(group.minSelects) : "0",
    maxSelects: group?.maxSelects === null || group === null ? "" : String(group.maxSelects),
  };
}

/** The engine merges partial updates against the stored row. */
function toBody(values: ModifierGroupFormValues) {
  return {
    name: values.name,
    minSelects: values.minSelects.trim() === "" ? 0 : Number(values.minSelects.trim()),
    maxSelects:
      values.maxSelects.trim() === "" ? null : Number(values.maxSelects.trim()),
  };
}

function ModifierGroupForm({
  group,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: ModifierGroupFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = group === null;
  const formDictionary = dictionary.form;

  const schema = useMemo(
    () => createModifierGroupFormSchema(formDictionary.messages),
    [formDictionary],
  );

  const form = useForm<ModifierGroupFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(group),
    resetOptions: { keepDirtyValues: true },
  });

  // Create mode only: when off, a successful save clears the name and the
  // selection limits and refocuses the name field so groups can be entered
  // back to back.
  const [closeAfterSave, setCloseAfterSave] = useState(true);

  const mutation = useMutation({
    mutationFn: (values: ModifierGroupFormValues) =>
      isCreateMode
        ? createModifierGroup(toBody(values))
        : updateModifierGroup(group.id, toBody(values)),
    onSuccess: async (data) => {
      if (!data.modifierGroup) {
        queryClient.invalidateQueries({
          queryKey: [CATALOG_MODIFIER_GROUPS_PATH],
        });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({
        queryKey: [CATALOG_MODIFIER_GROUPS_PATH],
      });

      toast.success(
        isCreateMode ? dictionary.toasts.created : dictionary.toasts.updated,
      );

      // "Close after save" off in create mode: keep the dialog open for the
      // next group — clear the name and selection limits, focus the name.
      if (isCreateMode && !closeAfterSave) {
        form.reset(
          { name: "", minSelects: "0", maxSelects: "" },
          // keepFieldsRef preserves the field registrations (setFocus reads
          // them) and keepDefaultValues makes the cleared state the new
          // pristine baseline, so the submit button re-disables until the
          // next group is typed.
          { keepFieldsRef: true, keepDefaultValues: true, keepDirty: false, keepDirtyValues: false }
        );
        form.setFocus("name", { shouldSelect: true });

        return;
      }

      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateModifierGroupErrorStatus(error)
        : getUpdateModifierGroupErrorStatus(error);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.conflict);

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
  const isMinSelectsInvalid = form.formState.errors.minSelects !== undefined;
  const isMaxSelectsInvalid = form.formState.errors.maxSelects !== undefined;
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
          <FieldLabel htmlFor="modifier-group-name">
            {formDictionary.name.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                id="modifier-group-name"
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={isMinSelectsInvalid ? "" : undefined}>
            <FieldLabel htmlFor="modifier-group-min-selects">
              {formDictionary.minSelects.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="minSelects"
              render={({ field }) => (
                <Input
                  id="modifier-group-min-selects"
                  type="number"
                  min={0}
                  step={1}
                  aria-invalid={isMinSelectsInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            <FieldDescription>
              {formDictionary.minSelects.hint}
            </FieldDescription>
            {isMinSelectsInvalid ? (
              <FieldError errors={[form.formState.errors.minSelects]} />
            ) : null}
          </Field>
          <Field data-invalid={isMaxSelectsInvalid ? "" : undefined}>
            <FieldLabel htmlFor="modifier-group-max-selects">
              {formDictionary.maxSelects.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="maxSelects"
              render={({ field }) => (
                <Input
                  id="modifier-group-max-selects"
                  type="number"
                  min={0}
                  step={1}
                  aria-invalid={isMaxSelectsInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            <FieldDescription>
              {formDictionary.maxSelects.hint}
            </FieldDescription>
            {isMaxSelectsInvalid ? (
              <FieldError errors={[form.formState.errors.maxSelects]} />
            ) : null}
          </Field>
        </div>
        {isCreateMode ? (
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="modifier-group-close-after-save">
                {dictionary.form.closeAfterSave.label}
              </FieldLabel>
              <Switch
                id="modifier-group-close-after-save"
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
            ? formDictionary.submitLabel.create
            : formDictionary.submitLabel.edit}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type { ModifierGroupFormProps };
export { ModifierGroupForm };
