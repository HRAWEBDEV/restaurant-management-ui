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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

import type { FloorSection } from "../schemas/floor-section-schema";
import { createTableFormSchema } from "../schemas/floor-table-schema";
import type {
  FloorTable,
  TableFormValues,
} from "../schemas/floor-table-schema";
import {
  FLOOR_TABLES_PATH,
  createTable,
  getCreateTableErrorStatus,
  getUpdateTableErrorStatus,
  updateTable,
} from "../services/floor-service";

type TableFormProps = {
  /** The table to edit, or `null` to create a new one. */
  table: FloorTable | null;
  /** The workspace's active sections, offered for assignment. */
  sections: FloorSection[];
  dictionary: FloorDictionary["tables"];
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

function toFormValues(table: FloorTable | null): TableFormValues {
  return {
    name: table?.name ?? "",
    seatCount: table ? String(table.seatCount) : "",
    sectionId: table?.sectionId ?? "",
  };
}

/** An empty section means "unassigned" and is sent as `null` to the engine. */
function toBody(values: TableFormValues) {
  return {
    name: values.name,
    seatCount: Number(values.seatCount),
    sectionId: values.sectionId ? values.sectionId : null,
  };
}

function TableForm({
  table,
  sections,
  dictionary,
  onSuccess,
  footerLeading,
  className,
  ...props
}: TableFormProps) {
  const queryClient = useQueryClient();
  const isCreateMode = table === null;

  const schema = useMemo(
    () => createTableFormSchema(dictionary.form.messages),
    [dictionary],
  );

  const sectionItems = useMemo(() => {
    // The select primarily offers active sections; a table's stored section
    // is always appended when archived, so the trigger can render its name.
    const options = sections.filter((section) => section.isActive);

    if (
      table?.sectionId &&
      !options.some((section) => section.id === table.sectionId)
    ) {
      const stored = sections.find(
        (section) => section.id === table.sectionId
      );

      if (stored) options.push(stored);
    }

    return [
      { value: "", label: dictionary.form.section.none },
      ...options.map((section) => ({
        value: section.id,
        label: section.name,
      })),
    ];
  }, [sections, table, dictionary]);

  const form = useForm<TableFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(table),
    resetOptions: { keepDirtyValues: true },
  });

  // Create mode only: when off, a successful save clears the name and seat
  // count and refocuses the name field so tables can be entered back to back.
  const [closeAfterSave, setCloseAfterSave] = useState(true);

  const mutation = useMutation({
    mutationFn: (values: TableFormValues) =>
      isCreateMode
        ? createTable(toBody(values))
        : updateTable(table.id, toBody(values)),
    onSuccess: async (data) => {
      if (!data.table) {
        queryClient.invalidateQueries({ queryKey: [FLOOR_TABLES_PATH] });
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [FLOOR_TABLES_PATH] });

      toast.success(
        isCreateMode
          ? dictionary.toasts.created
          : dictionary.toasts.updated
      );

      // "Close after save" off in create mode: keep the dialog open for the
      // next table — clear name/seats, keep the section, focus the name.
      if (isCreateMode && !closeAfterSave) {
        form.reset(
          {
            name: "",
            seatCount: "",
            sectionId: form.getValues("sectionId"),
          },
          // keepFieldsRef preserves the field registrations (setFocus reads
          // them) and keepDefaultValues makes the cleared state the new
          // pristine baseline, so the submit button re-disables until the
          // next table is typed.
          { keepFieldsRef: true, keepDefaultValues: true, keepDirty: false, keepDirtyValues: false }
        );
        form.setFocus("name", { shouldSelect: true });

        return;
      }

      onSuccess?.();
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateTableErrorStatus(error)
        : getUpdateTableErrorStatus(error);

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
  const isSeatCountInvalid = form.formState.errors.seatCount !== undefined;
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
          <FieldLabel htmlFor="table-name">
            {dictionary.form.name.label}
          </FieldLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                id="table-name"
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
          <Field data-invalid={isSeatCountInvalid ? "" : undefined}>
            <FieldLabel htmlFor="table-seat-count">
              {dictionary.form.seatCount.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="seatCount"
              render={({ field }) => (
                <Input
                  id="table-seat-count"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder={dictionary.form.seatCount.placeholder}
                  aria-invalid={isSeatCountInvalid}
                  disabled={mutation.isPending}
                  {...field}
                />
              )}
            />
            {isSeatCountInvalid ? (
              <FieldError errors={[form.formState.errors.seatCount]} />
            ) : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="table-section">
              {dictionary.form.section.label}
            </FieldLabel>
            <Controller
              control={form.control}
              name="sectionId"
              render={({ field }) => (
                <Select
                  items={sectionItems}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value ?? "")}
                  disabled={mutation.isPending}
                >
                  <SelectTrigger
                    id="table-section"
                    aria-label={dictionary.form.section.label}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sectionItems.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        </div>
        {isCreateMode ? (
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="table-close-after-save">
                {dictionary.form.closeAfterSave.label}
              </FieldLabel>
              <Switch
                id="table-close-after-save"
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

export type { TableFormProps };
export { TableForm };
