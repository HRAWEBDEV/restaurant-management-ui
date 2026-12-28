"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Dictionary as FloorDictionary } from "@/internalization/dictionaries/floor/dictionary";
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

import { createSectionFormSchema } from "../schemas/floor-section-schema";
import type {
  FloorSection,
  SectionFormValues,
} from "../schemas/floor-section-schema";
import {
  FLOOR_SECTIONS_PATH,
  createSection,
  getCreateSectionErrorStatus,
  getUpdateSectionErrorStatus,
  updateSection,
} from "../services/floor-service";

type SectionFormProps = {
  /** The section to edit, or `null` to create a new one. */
  section: FloorSection | null;
  dictionary: FloorDictionary["sections"];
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

function toFormValues(section: FloorSection | null): SectionFormValues {
  return {
    name: section?.name ?? "",
    position: section ? String(section.position) : "",
  };
}

/** An empty position means "unchanged" and is omitted from the body. */
function toBody(values: SectionFormValues) {
  return {
    name: values.name,
    ...(values.position === "" ? {} : { position: Number(values.position) }),
  };
}

function SectionForm({
  section,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: SectionFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = section === null;

  const schema = useMemo(
    () => createSectionFormSchema(dictionary.form.messages),
    [dictionary],
  );

  const form = useForm<SectionFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(section),
    resetOptions: { keepDirtyValues: true },
  });

  // Create mode only: when off, a successful save clears the name and order
  // and refocuses the name field so sections can be entered back to back.
  const [closeAfterSave, setCloseAfterSave] = useState(true);

  const mutation = useMutation({
    mutationFn: (values: SectionFormValues) =>
      isCreateMode
        ? createSection(toBody(values))
        : updateSection(section.id, toBody(values)),
    onSuccess: async (data) => {
      if (!data.section) {
        queryClient.invalidateQueries({ queryKey: [FLOOR_SECTIONS_PATH] });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [FLOOR_SECTIONS_PATH] });

      toast.success(
        isCreateMode
          ? dictionary.toasts.created
          : dictionary.toasts.updated
      );

      // "Close after save" off in create mode: keep the dialog open for the
      // next section — clear name and order, focus the name.
      if (isCreateMode && !closeAfterSave) {
        form.reset(
          { name: "", position: "" },
          // keepFieldsRef preserves the field registrations (setFocus reads
          // them) and keepDefaultValues makes the cleared state the new
          // pristine baseline, so the submit button re-disables until the
          // next section is typed.
          { keepFieldsRef: true, keepDefaultValues: true, keepDirty: false, keepDirtyValues: false }
        );
        form.setFocus("name", { shouldSelect: true });

        return;
      }

      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateSectionErrorStatus(error)
        : getUpdateSectionErrorStatus(error);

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
  const isPositionInvalid = form.formState.errors.position !== undefined;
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
          <FieldLabel htmlFor="section-name">
            {dictionary.form.name.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                id="section-name"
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
        <Field data-invalid={isPositionInvalid ? "" : undefined}>
          <FieldLabel htmlFor="section-position">
            {dictionary.form.position.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="position"
            render={({ field }) => (
              <Input
                id="section-position"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder={dictionary.form.position.placeholder}
                aria-invalid={isPositionInvalid}
                disabled={mutation.isPending}
                {...field}
              />
            )}
          />
          {isPositionInvalid ? (
            <FieldError errors={[form.formState.errors.position]} />
          ) : null}
        </Field>
        {isCreateMode ? (
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="section-close-after-save">
                {dictionary.form.closeAfterSave.label}
              </FieldLabel>
              <Switch
                id="section-close-after-save"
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

export type { SectionFormProps };
export { SectionForm };
