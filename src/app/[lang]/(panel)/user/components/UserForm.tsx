"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUser } from "@/app/[lang]/(panel)/services/user-context";
import type { SettingsDictionary } from "@/services/dictionary-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { createUserInfoFormSchema } from "../schemas/user-info-schema";
import type { UserInfoFormValues } from "../schemas/user-info-schema";
import {
  USER_INFO_PATH,
  getUpdateUserInfoErrorStatus,
  updateUserInfo,
} from "../services/user-service";
import type { PanelUser, UpdateUserInfoBody } from "../services/user-service";

type UserFormDictionary = SettingsDictionary["user"];

function toFormValues(user: PanelUser | null): UserInfoFormValues {
  return {
    name: user?.name ?? "",
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    username: user?.username ?? "",
  };
}

/** Empty username is omitted so the engine keeps the current one. */
function toUpdateUserInfoBody(
  values: UserInfoFormValues,
): UpdateUserInfoBody {
  return {
    name: values.name,
    firstName: values.firstName,
    lastName: values.lastName,
    ...(values.username ? { username: values.username } : {}),
  };
}

function UserForm({
  dictionary,
  className,
  ...props
}: React.ComponentProps<"div"> & { dictionary: UserFormDictionary }) {
  const { user } = useUser();
  const queryClient = useQueryClient();

  const schema = useMemo(
    () =>
      createUserInfoFormSchema({
        nameRequired: dictionary.messages.nameRequired,
        firstNameRequired: dictionary.messages.firstNameRequired,
        lastNameRequired: dictionary.messages.lastNameRequired,
        usernameInvalid: dictionary.messages.usernameInvalid,
      }),
    [dictionary]
  );

  const form = useForm<UserInfoFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(user),
    resetOptions: { keepDirtyValues: true },
  });

  const mutation = useMutation({
    mutationFn: updateUserInfo,
    onSuccess: (data) => {
      queryClient.setQueryData([USER_INFO_PATH], data);
      toast.success(dictionary.success);
    },
    onError: (error) => {
      const status = getUpdateUserInfoErrorStatus(error);

      const message =
        status === 409
          ? dictionary.errors.usernameTaken
          : status === 400
            ? dictionary.errors.invalid
            : dictionary.errors.generic;

      toast.error(message);
    },
  });

  const isSubmitting = form.formState.isSubmitting || mutation.isPending;

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
        <p className="text-sm text-muted-foreground">
          {dictionary.description}
        </p>
      </div>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) =>
          mutation.mutate(toUpdateUserInfoBody(values))
        )}
      >
        <FieldGroup className="max-w-md gap-4">
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  {dictionary.fields.name.label}
                </FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder={dictionary.fields.name.placeholder}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <div className="grid grid-cols-2 gap-4">
            <Controller
              name="firstName"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>
                    {dictionary.fields.firstName.label}
                  </FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    placeholder={dictionary.fields.firstName.placeholder}
                    autoComplete="given-name"
                    aria-invalid={fieldState.invalid}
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
                    {dictionary.fields.lastName.label}
                  </FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    placeholder={dictionary.fields.lastName.placeholder}
                    autoComplete="family-name"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </div>
          <Controller
            name="username"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  {dictionary.fields.username.label}
                </FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder={dictionary.fields.username.placeholder}
                  autoComplete="username"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <Field>
            <FieldLabel htmlFor="user-form-email">
              {dictionary.fields.email.label}
            </FieldLabel>
            <Input
              id="user-form-email"
              value={user?.email ?? ""}
              disabled
              autoComplete="email"
            />
            <FieldDescription>
              {dictionary.fields.email.hint}
            </FieldDescription>
          </Field>
          <Field>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? dictionary.pending : dictionary.submit}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </div>
  );
}

export { UserForm };
export type { UserFormDictionary };
