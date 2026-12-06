"use client";

import { useMemo, useRef, useState } from "react";
import { Loader2Icon, TrashIcon, UploadIcon } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useUser } from "@/app/[lang]/(panel)/services/user-context";
import { cn } from "@/lib/utils";
import { getStaticAssetUrl } from "@/lib/static-url";
import { PasswordInput } from "@/components/PasswordInput";
import { useDictionary } from "@/services/dictionary-context";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

import { createUserInfoFormSchema } from "../schemas/user-info-schema";
import type { UserInfoFormValues } from "../schemas/user-info-schema";
import { createUserPasswordFormSchema } from "../schemas/user-password-schema";
import type { UserPasswordFormValues } from "../schemas/user-password-schema";
import {
  USER_IMAGE_FILE_TYPES,
  USER_INFO_PATH,
  changePassword,
  getChangePasswordErrorStatus,
  getUpdateUserImageErrorStatus,
  getUpdateUserInfoErrorStatus,
  updateUserImage,
  updateUserInfo,
} from "../services/user-service";
import type { PanelUser, UpdateUserInfoBody } from "../services/user-service";

function getInitials(user: PanelUser | null): string {
  const name = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim();

  return name.slice(0, 2) || "؟";
}

function toFormValues(user: PanelUser | null): UserInfoFormValues {
  return {
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    username: user?.username ?? "",
  };
}

/** The display name is derived; empty username is omitted so the engine keeps the current one. */
function toUpdateUserInfoBody(values: UserInfoFormValues): UpdateUserInfoBody {
  return {
    name: `${values.firstName} ${values.lastName}`.trim(),
    firstName: values.firstName,
    lastName: values.lastName,
    ...(values.username ? { username: values.username } : {}),
  };
}

function UserForm({ className, ...props }: React.ComponentProps<"div">) {
  const { shared } = useDictionary();
  const dictionary = shared.user;
  const { user } = useUser();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [removeImageOpen, setRemoveImageOpen] = useState(false);
  const removeImageConfirm = dictionary.image.removeConfirm;

  const schema = useMemo(
    () =>
      createUserInfoFormSchema({
        firstNameRequired: dictionary.messages.firstNameRequired,
        lastNameRequired: dictionary.messages.lastNameRequired,
        usernameInvalid: dictionary.messages.usernameInvalid,
      }),
    [dictionary],
  );

  const form = useForm<UserInfoFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(user),
    resetOptions: { keepDirtyValues: true },
  });

  const passwordDictionary = dictionary.password;
  const passwordSchema = useMemo(
    () =>
      createUserPasswordFormSchema({
        currentPasswordRequired:
          passwordDictionary.messages.currentPasswordRequired,
        newPasswordRequired: passwordDictionary.messages.newPasswordRequired,
        newPasswordMin: passwordDictionary.messages.newPasswordMin,
        newPasswordMax: passwordDictionary.messages.newPasswordMax,
        confirmRequired: passwordDictionary.messages.confirmRequired,
        confirmMismatch: passwordDictionary.messages.confirmMismatch,
      }),
    [passwordDictionary],
  );

  const passwordForm = useForm<UserPasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
      revokeOtherSessions: true,
    },
  });

  const setUser = (data: { user: PanelUser | null }) => {
    queryClient.setQueryData([USER_INFO_PATH], data);
  };

  const mutation = useMutation({
    mutationFn: updateUserInfo,
    onSuccess: (data) => {
      setUser(data);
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

  const imageMutation = useMutation({
    mutationFn: updateUserImage,
    onSuccess: (data) => {
      setUser(data);
      toast.success(dictionary.imageSuccess);
    },
    onError: (error) => {
      const message =
        getUpdateUserImageErrorStatus(error) === 400
          ? dictionary.errors.imageInvalid
          : dictionary.errors.generic;

      toast.error(message);
    },
  });

  const removeImageMutation = useMutation({
    mutationFn: () => updateUserInfo({ image: null }),
    onSuccess: (data) => {
      setUser(data);
      toast.success(dictionary.imageSuccess);
    },
    onError: () => {
      toast.error(dictionary.errors.generic);
    },
  });

  const isSubmitting = form.formState.isSubmitting || mutation.isPending;
  const isImagePending =
    imageMutation.isPending || removeImageMutation.isPending;

  const passwordMutation = useMutation({
    mutationFn: changePassword,
    onSuccess: (data) => {
      setUser(data);
      passwordForm.reset();
      toast.success(passwordDictionary.success);
    },
    onError: (error) => {
      const status = getChangePasswordErrorStatus(error);

      const message =
        status === 401
          ? passwordDictionary.errors.wrongPassword
          : status === 400
            ? passwordDictionary.errors.invalid
            : passwordDictionary.errors.generic;

      toast.error(message);
    },
  });

  const isPasswordSubmitting =
    passwordForm.formState.isSubmitting || passwordMutation.isPending;

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (file) {
      imageMutation.mutate({ image: file });
    }
  }

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <h2 className="text-lg font-semibold">{dictionary.title}</h2>
      <div className="flex flex-col items-center gap-4 mb-4">
        <Avatar className="size-32">
          {user?.image ? (
            <AvatarImage
              src={getStaticAssetUrl(user.image)}
              alt={dictionary.image.alt}
            />
          ) : null}
          <AvatarFallback className="text-xl">
            {getInitials(user)}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept={USER_IMAGE_FILE_TYPES.join(",")}
            onChange={handleFileChange}
          />
          <Button
            className="w-32"
            type="button"
            variant="destructive"
            size="sm"
            disabled={isImagePending || !user?.image}
            onClick={() => setRemoveImageOpen(true)}
          >
            <TrashIcon />
            {dictionary.image.remove}
          </Button>
          <Button
            className="w-32"
            type="button"
            size="sm"
            disabled={isImagePending}
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadIcon />
            {dictionary.image.upload}
          </Button>
        </div>
      </div>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) =>
          mutation.mutate(toUpdateUserInfoBody(values)),
        )}
      >
        <FieldGroup className="gap-4">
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
            <FieldDescription className="hidden">
              {dictionary.fields.email.hint}
            </FieldDescription>
          </Field>
          <div className="flex flex-col gap-2 md:flex-row md:justify-end">
            <Button
              type="submit"
              className="w-full md:w-32"
              disabled={isSubmitting || !form.formState.isDirty}
            >
              {isSubmitting ? dictionary.pending : dictionary.submit}
            </Button>
          </div>
        </FieldGroup>
      </form>
      <form
        noValidate
        className="flex flex-col gap-4 border-t pt-4"
        onSubmit={passwordForm.handleSubmit((values) =>
          passwordMutation.mutate({
            currentPassword: values.currentPassword,
            newPassword: values.newPassword,
            revokeOtherSessions: values.revokeOtherSessions,
          }),
        )}
      >
        <h3 className="text-lg font-semibold">{passwordDictionary.title}</h3>
        <FieldGroup className="gap-4">
          <Controller
            name="currentPassword"
            control={passwordForm.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  {passwordDictionary.fields.currentPassword.label}
                </FieldLabel>
                <PasswordInput
                  {...field}
                  id={field.name}
                  placeholder={passwordDictionary.fields.currentPassword.placeholder}
                  autoComplete="current-password"
                  aria-invalid={fieldState.invalid}
                  disabled={isPasswordSubmitting}
                  showLabel={passwordDictionary.fields.show}
                  hideLabel={passwordDictionary.fields.hide}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <Controller
            name="newPassword"
            control={passwordForm.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  {passwordDictionary.fields.newPassword.label}
                </FieldLabel>
                <PasswordInput
                  {...field}
                  id={field.name}
                  placeholder={passwordDictionary.fields.newPassword.placeholder}
                  autoComplete="new-password"
                  aria-invalid={fieldState.invalid}
                  disabled={isPasswordSubmitting}
                  showLabel={passwordDictionary.fields.show}
                  hideLabel={passwordDictionary.fields.hide}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <Controller
            name="confirmPassword"
            control={passwordForm.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  {passwordDictionary.fields.confirmPassword.label}
                </FieldLabel>
                <PasswordInput
                  {...field}
                  id={field.name}
                  placeholder={passwordDictionary.fields.confirmPassword.placeholder}
                  autoComplete="new-password"
                  aria-invalid={fieldState.invalid}
                  disabled={isPasswordSubmitting}
                  showLabel={passwordDictionary.fields.show}
                  hideLabel={passwordDictionary.fields.hide}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-sm font-medium">
                {passwordDictionary.revokeOtherSessions.label}
              </span>
              <span className="text-xs text-muted-foreground">
                {passwordDictionary.revokeOtherSessions.description}
              </span>
            </div>
            <Controller
              name="revokeOtherSessions"
              control={passwordForm.control}
              render={({ field }) => (
                <Switch
                  dir="ltr"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  aria-label={passwordDictionary.revokeOtherSessions.label}
                  disabled={isPasswordSubmitting}
                />
              )}
            />
          </div>
          <div className="flex flex-col gap-2 md:flex-row md:justify-end">
            <Button
              type="submit"
              className="w-full md:w-32"
              disabled={isPasswordSubmitting || !passwordForm.formState.isDirty}
            >
              {isPasswordSubmitting
                ? passwordDictionary.pending
                : passwordDictionary.submit}
            </Button>
          </div>
        </FieldGroup>
      </form>
      <AlertDialog open={removeImageOpen} onOpenChange={setRemoveImageOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <TrashIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>{removeImageConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {removeImageConfirm.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeImageMutation.isPending}>
              {removeImageConfirm.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removeImageMutation.isPending}
              onClick={() =>
                removeImageMutation.mutate(undefined, {
                  onSuccess: () => setRemoveImageOpen(false),
                })
              }
            >
              {removeImageMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <TrashIcon />
              )}
              {removeImageConfirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export { UserForm };
