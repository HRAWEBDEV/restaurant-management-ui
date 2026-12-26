"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Dictionary } from "@/internalization/dictionaries/auth/dictionary";

import { createSignUpFormSchema } from "@/app/[lang]/(auth)/schemas/sign-up-schema";
import type { SignUpFormValues } from "@/app/[lang]/(auth)/schemas/sign-up-schema";
import {
  createAccount,
  getSignUpErrorStatus,
} from "@/app/[lang]/(auth)/services/sign-up-service";
import { getCurrencies } from "@/lib/currencies";
import type { CurrencyOption } from "@/lib/currencies";
import { cn } from "@/lib/utils";
import { useLocale } from "@/internalization/locale-context";
import { useLogin } from "@/hooks/use-login";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/PasswordInput";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type SignUpDictionary = Dictionary["signUp"];
type SignUpTab = "account" | "organization";

/** Fields collected in the first tab; validated before switching to the second. */
const ACCOUNT_FIELDS = [
  "firstName",
  "lastName",
  "username",
  "email",
  "password",
] as const satisfies readonly (keyof SignUpFormValues)[];

const DEFAULT_VALUES: SignUpFormValues = {
  firstName: "",
  lastName: "",
  username: "",
  email: "",
  password: "",
  organizationName: "",
  organizationDescription: "",
  workspaceName: "",
  workspaceDescription: "",
  workspaceCurrency: "",
};

function SignUpForm({
  dictionary,
  className,
  ...props
}: React.ComponentProps<"div"> & { dictionary: SignUpDictionary }) {
  const { login } = useLogin();
  const { locale } = useLocale();
  const [tab, setTab] = useState<SignUpTab>("account");

  const signInHref = `/${locale}/sign-in`;

  const currencyOptions = useMemo<CurrencyOption[]>(
    () => getCurrencies(locale),
    [locale],
  );

  const currencyItems = useMemo(
    () =>
      ComboboxPrimitive.createItems(currencyOptions, {
        getValue: (option) => option.code,
        getLabel: (option) => option.label,
      }),
    [currencyOptions],
  );

  const schema = useMemo(
    () =>
      createSignUpFormSchema({
        firstNameRequired: dictionary.messages.firstNameRequired,
        lastNameRequired: dictionary.messages.lastNameRequired,
        usernameInvalid: dictionary.messages.usernameInvalid,
        emailInvalid: dictionary.messages.emailInvalid,
        passwordMin: dictionary.messages.passwordMin,
        passwordMax: dictionary.messages.passwordMax,
        organizationNameRequired: dictionary.messages.organizationNameRequired,
        workspaceNameInvalid: dictionary.messages.workspaceNameInvalid,
        workspaceCurrencyInvalid: dictionary.messages.workspaceCurrencyInvalid,
      }),
    [dictionary]
  );

  const form = useForm<SignUpFormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  const mutation = useMutation({
    mutationFn: createAccount,
    onSuccess: () => {
      toast.success(dictionary.success);
      login();
    },
    onError: (error) => {
      const status = getSignUpErrorStatus(error);

      const message =
        status === 422
          ? dictionary.errors.userExists
          : status === 400
            ? dictionary.errors.invalid
            : dictionary.errors.generic;

      toast.error(message);
    },
  });

  const isSubmitting = form.formState.isSubmitting || mutation.isPending;

  async function handleContinue() {
    const isValid = await form.trigger([...ACCOUNT_FIELDS]);

    if (isValid) {
      setTab("organization");
    }
  }

  function handleSubmitInvalid(errors: {
    [K in keyof SignUpFormValues]?: { message?: string };
  }) {
    // Surface account-tab errors that would otherwise be hidden while the
    // organization tab is active.
    if (ACCOUNT_FIELDS.some((name) => errors[name])) {
      setTab("account");
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form
            className="p-6 md:p-8"
            noValidate
            onSubmit={form.handleSubmit(
              (values) => mutation.mutate(values),
              handleSubmitInvalid
            )}
          >
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-2xl font-bold">{dictionary.title}</h1>
                <p className="text-balance text-muted-foreground">
                  {dictionary.subtitle}
                </p>
              </div>
              <Tabs
                value={tab}
                onValueChange={(value) => setTab(value as SignUpTab)}
              >
                <TabsList className="w-full">
                  <TabsTrigger value="account">
                    {dictionary.tabs.account}
                  </TabsTrigger>
                  <TabsTrigger value="organization">
                    {dictionary.tabs.organization}
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="account">
                  <FieldGroup className="gap-4">
                    <div className="grid grid-cols-2 gap-4">
                      <Controller
                        name="firstName"
                        control={form.control}
                        render={({ field, fieldState }) => (
                          <Field data-invalid={fieldState.invalid}>
                            <FieldLabel htmlFor={field.name}>
                              {dictionary.user.firstName.label}
                            </FieldLabel>
                            <Input
                              {...field}
                              id={field.name}
                              placeholder={dictionary.user.firstName.placeholder}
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
                              {dictionary.user.lastName.label}
                            </FieldLabel>
                            <Input
                              {...field}
                              id={field.name}
                              placeholder={dictionary.user.lastName.placeholder}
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
                            {dictionary.user.username.label}
                          </FieldLabel>
                          <Input
                            {...field}
                            id={field.name}
                            type="text"
                            placeholder={dictionary.user.username.placeholder}
                            autoComplete="username"
                            aria-invalid={fieldState.invalid}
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
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor={field.name}>
                            {dictionary.user.email.label}
                          </FieldLabel>
                          <Input
                            {...field}
                            id={field.name}
                            type="email"
                            placeholder={dictionary.user.email.placeholder}
                            autoComplete="email"
                            aria-invalid={fieldState.invalid}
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
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor={field.name}>
                            {dictionary.user.password.label}
                          </FieldLabel>
                          <PasswordInput
                            {...field}
                            id={field.name}
                            showLabel={dictionary.user.password.show}
                            hideLabel={dictionary.user.password.hide}
                            placeholder={dictionary.user.password.placeholder}
                            autoComplete="new-password"
                            aria-invalid={fieldState.invalid}
                          />
                          {fieldState.invalid && (
                            <FieldError errors={[fieldState.error]} />
                          )}
                        </Field>
                      )}
                    />
                    <Field>
                      <Button type="button" onClick={handleContinue}>
                        {dictionary.continue}
                      </Button>
                    </Field>
                  </FieldGroup>
                </TabsContent>
                <TabsContent value="organization">
                  <FieldGroup className="gap-4">
                    <Controller
                      name="organizationName"
                      control={form.control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor={field.name}>
                            {dictionary.organization.name.label}
                          </FieldLabel>
                          <Input
                            {...field}
                            id={field.name}
                            placeholder={dictionary.organization.name.placeholder}
                            aria-invalid={fieldState.invalid}
                          />
                          {fieldState.invalid && (
                            <FieldError errors={[fieldState.error]} />
                          )}
                        </Field>
                      )}
                    />
                    <Controller
                      name="organizationDescription"
                      control={form.control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor={field.name}>
                            {dictionary.organization.description.label}
                          </FieldLabel>
                          <Textarea
                            {...field}
                            id={field.name}
                            placeholder={
                              dictionary.organization.description.placeholder
                            }
                            aria-invalid={fieldState.invalid}
                          />
                        </Field>
                      )}
                    />
                    <Controller
                      name="workspaceName"
                      control={form.control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor={field.name}>
                            {dictionary.workspace.name.label}
                          </FieldLabel>
                          <Input
                            {...field}
                            id={field.name}
                            placeholder={dictionary.workspace.name.placeholder}
                            aria-invalid={fieldState.invalid}
                          />
                          {fieldState.invalid && (
                            <FieldError errors={[fieldState.error]} />
                          )}
                        </Field>
                      )}
                    />
                    <Controller
                      name="workspaceCurrency"
                      control={form.control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor={field.name}>
                            {dictionary.workspace.currency.label}
                          </FieldLabel>
                          <Combobox
                            items={currencyItems}
                            value={field.value || null}
                            onValueChange={(value) => field.onChange(value ?? "")}
                          >
                            <ComboboxInput
                              id={field.name}
                              placeholder={
                                dictionary.workspace.currency.placeholder
                              }
                              aria-invalid={fieldState.invalid}
                              showClear
                            />
                            <ComboboxContent>
                              <ComboboxList>
                                {(option: CurrencyOption) => (
                                  <ComboboxItem
                                    key={option.code}
                                    value={option.code}
                                  >
                                    {option.label}
                                  </ComboboxItem>
                                )}
                              </ComboboxList>
                              <ComboboxEmpty>
                                {dictionary.workspace.currency.notFound}
                              </ComboboxEmpty>
                            </ComboboxContent>
                          </Combobox>
                          {fieldState.invalid && (
                            <FieldError errors={[fieldState.error]} />
                          )}
                        </Field>
                      )}
                    />
                    <Controller
                      name="workspaceDescription"
                      control={form.control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor={field.name}>
                            {dictionary.workspace.description.label}
                          </FieldLabel>
                          <Textarea
                            {...field}
                            id={field.name}
                            placeholder={
                              dictionary.workspace.description.placeholder
                            }
                            aria-invalid={fieldState.invalid}
                          />
                        </Field>
                      )}
                    />
                    <Field className="grid grid-cols-2 gap-4">
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => setTab("account")}
                        disabled={isSubmitting}
                      >
                        {dictionary.back}
                      </Button>
                      <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? dictionary.pending : dictionary.submit}
                      </Button>
                    </Field>
                  </FieldGroup>
                </TabsContent>
              </Tabs>
              <FieldDescription className="text-center">
                {dictionary.signIn.prompt}{" "}
                <Link href={signInHref}>{dictionary.signIn.link}</Link>
              </FieldDescription>
            </FieldGroup>
          </form>
          <div className="relative hidden bg-muted md:block">
            <Image
              src="/placeholder.svg"
              alt=""
              fill
              className="object-cover dark:brightness-[0.2] dark:grayscale"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export { SignUpForm };
export type { SignUpDictionary };
