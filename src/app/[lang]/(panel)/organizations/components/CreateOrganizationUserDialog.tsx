"use client";

import * as React from "react";
import { UserPlusIcon } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  WORKSPACES_PATH,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { useDictionary } from "@/services/dictionary-context";

import { ORGANIZATIONS_PATH, createOrganizationUser, getCreateOrganizationUserErrorStatus } from "../services/organization-service";
import {
  createOrganizationUserFormSchema,
} from "../schemas/create-organization-user-schema";
import type { OrganizationUserFormValues } from "../schemas/create-organization-user-schema";

type CreateOrganizationUserDialogProps = {
  organizationId: string;
  activeWorkspaceId: string | null;
};

function getCreateActionMessage(
  status: number | null,
  errors: Record<
    "invalid" | "forbidden" | "notFound" | "conflict" | "generic",
    string
  >,
): string {
  if (status === 400) return errors.invalid;
  if (status === 401 || status === 403) return errors.forbidden;
  if (status === 404) return errors.notFound;
  if (status === 409) return errors.conflict;

  return errors.generic;
}

function CreateOrganizationUserDialog({
  organizationId,
  activeWorkspaceId,
}: CreateOrganizationUserDialogProps) {
  const { shared } = useDictionary();
  const create = shared.organization.members.create;
  const [open, setOpen] = React.useState(false);
  const [joinWorkspace, setJoinWorkspace] = React.useState(true);
  const queryClient = useQueryClient();

  const formSchema = React.useMemo(
    () =>
      createOrganizationUserFormSchema({
        firstNameRequired: create.messages.firstNameRequired,
        lastNameRequired: create.messages.lastNameRequired,
        usernameInvalid: create.messages.usernameInvalid,
        emailRequired: create.messages.emailRequired,
        emailInvalid: create.messages.emailInvalid,
        passwordMin: create.messages.passwordMin,
        passwordMax: create.messages.passwordMax,
      }),
    [create.messages],
  );

  const form = useForm<OrganizationUserFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      username: "",
      email: "",
      password: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: OrganizationUserFormValues) =>
      createOrganizationUser({
        name: `${values.firstName} ${values.lastName}`.trim(),
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        password: values.password,
        ...(values.username ? { username: values.username } : {}),
        ...(joinWorkspace && activeWorkspaceId
          ? { workspaceId: activeWorkspaceId }
          : {}),
      }),
    onSuccess: () => {
      form.reset();
      setJoinWorkspace(true);
      setOpen(false);
      queryClient.invalidateQueries({
        queryKey: [ORGANIZATIONS_PATH, organizationId, "members"],
      });

      if (joinWorkspace && activeWorkspaceId) {
        queryClient.invalidateQueries({
          queryKey: [WORKSPACES_PATH, activeWorkspaceId, "members"],
        });
      }

      toast.success(create.success);
    },
    onError: (error) => {
      toast.error(
        getCreateActionMessage(
          getCreateOrganizationUserErrorStatus(error),
          create.errors,
        ),
      );
    },
  });

  const isPending = createMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size="sm" variant="outline" aria-label={create.button}>
            <UserPlusIcon />
            {create.button}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 px-6 pt-6">
          <DialogTitle>{create.dialogTitle}</DialogTitle>
          <DialogDescription>{create.dialogDescription}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col gap-4"
          onSubmit={form.handleSubmit((values) =>
            createMutation.mutate(values),
          )}
        >
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-auto px-6 py-6">
            <div className="grid grid-cols-2 gap-4">
              <Controller
                name="firstName"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>
                      {create.fields.firstName.label}
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      placeholder={create.fields.firstName.placeholder}
                      autoComplete="off"
                      aria-invalid={fieldState.invalid}
                      disabled={isPending}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name="lastName"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>
                      {create.fields.lastName.label}
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      placeholder={create.fields.lastName.placeholder}
                      autoComplete="off"
                      aria-invalid={fieldState.invalid}
                      disabled={isPending}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name="email"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className="col-span-2"
                  >
                    <FieldLabel htmlFor={field.name}>
                      {create.fields.email.label}
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      type="email"
                      placeholder={create.fields.email.placeholder}
                      autoComplete="off"
                      aria-invalid={fieldState.invalid}
                      disabled={isPending}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name="username"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className="col-span-2"
                  >
                    <FieldLabel htmlFor={field.name}>
                      {create.fields.username.label}
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      placeholder={create.fields.username.placeholder}
                      autoComplete="off"
                      aria-invalid={fieldState.invalid}
                      disabled={isPending}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name="password"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className="col-span-2"
                  >
                    <FieldLabel htmlFor={field.name}>
                      {create.fields.password.label}
                    </FieldLabel>
                    <PasswordInput
                      {...field}
                      id={field.name}
                      placeholder={create.fields.password.placeholder}
                      autoComplete="new-password"
                      aria-invalid={fieldState.invalid}
                      disabled={isPending}
                      showLabel={create.fields.password.show}
                      hideLabel={create.fields.password.hide}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </div>
            {activeWorkspaceId ? (
              <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm font-medium">
                    {create.joinWorkspace.label}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {create.joinWorkspace.description}
                  </span>
                </div>
                <Switch
                  dir="ltr"
                  checked={joinWorkspace}
                  onCheckedChange={setJoinWorkspace}
                  aria-label={create.joinWorkspace.label}
                  disabled={isPending}
                />
              </div>
            ) : null}
          </div>
          <div className="shrink-0 px-6 pb-6">
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? <Spinner className="size-4" /> : <UserPlusIcon />}
              {create.submit}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { CreateOrganizationUserDialog };
export type { CreateOrganizationUserDialogProps };
