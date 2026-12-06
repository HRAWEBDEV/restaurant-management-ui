"use client";

import { useMemo, useRef, useState } from "react";
import { Loader2Icon, TrashIcon, UploadIcon } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { cn } from "@/lib/utils";
import { getStaticAssetUrl } from "@/lib/static-url";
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

import { createOrganizationInfoFormSchema } from "../schemas/organization-info-schema";
import type { OrganizationInfoFormValues } from "../schemas/organization-info-schema";
import {
  ORGANIZATION_LOGO_FILE_TYPES,
  ORGANIZATIONS_PATH,
  getOrganization,
  getUpdateOrganizationErrorStatus,
  getUpdateOrganizationLogoErrorStatus,
  updateOrganization,
  updateOrganizationLogo,
} from "../services/organization-service";
import type {
  GetOrganizationWithMembershipResponse,
  GetOrganizationsResponse,
  PanelOrganization,
} from "../services/organization-service";

function getInitials(organization: PanelOrganization | null): string {
  return organization?.name.trim().slice(0, 2) || "؟";
}

function toFormValues(
  organization: PanelOrganization | null,
): OrganizationInfoFormValues {
  return {
    name: organization?.name ?? "",
    description: organization?.description ?? "",
  };
}

/** An empty description means "cleared" and is sent as `null` to the engine. */
function toUpdateOrganizationInfoBody(values: OrganizationInfoFormValues) {
  return {
    name: values.name,
    description: values.description ? values.description : null,
  };
}

function OrganizationForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { shared } = useDictionary();
  const dictionary = shared.organization;
  const { activeOrganization } = useActiveWorkspace();
  const organizationId = activeOrganization?.id ?? null;
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [removeLogoOpen, setRemoveLogoOpen] = useState(false);
  const removeLogoConfirm = dictionary.logo.removeConfirm;

  const {
    data: detail,
    isLoading,
    isError,
  } = useQuery({
    queryKey: [ORGANIZATIONS_PATH, organizationId],
    queryFn: () => getOrganization(organizationId!),
    enabled: organizationId !== null,
  });

  const organization = detail?.organization ?? activeOrganization;
  const role = detail?.membership?.role ?? null;
  const { canOrganization } = usePermissions();
  const canEdit = canOrganization("organization:update");

  const schema = useMemo(
    () =>
      createOrganizationInfoFormSchema({
        nameRequired: dictionary.messages.nameRequired,
        nameTooLong: dictionary.messages.nameTooLong,
      }),
    [dictionary],
  );

  const form = useForm<OrganizationInfoFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(organization ?? null),
    resetOptions: { keepDirtyValues: true },
  });

  const setOrganizationData = (
    id: string,
    data: GetOrganizationWithMembershipResponse,
  ) => {
    queryClient.setQueryData([ORGANIZATIONS_PATH, id], data);
    queryClient.setQueryData<GetOrganizationsResponse>(
      [ORGANIZATIONS_PATH],
      (previous) =>
        previous
          ? {
              organizations: previous.organizations.map((item) =>
                item.id === id ? (data.organization ?? item) : item,
              ),
            }
          : previous,
    );
  };

  const mutation = useMutation({
    mutationFn: (values: OrganizationInfoFormValues) =>
      updateOrganization(organizationId!, toUpdateOrganizationInfoBody(values)),
    onSuccess: (data) => {
      setOrganizationData(organizationId!, {
        organization: data.organization,
        membership: detail?.membership ?? null,
      });
      toast.success(dictionary.success);
    },
    onError: (error) => {
      const status = getUpdateOrganizationErrorStatus(error);

      const message =
        status === 400
          ? dictionary.errors.invalid
          : status === 403
            ? dictionary.errors.forbidden
            : status === 404
              ? dictionary.errors.notFound
              : dictionary.errors.generic;

      toast.error(message);
    },
  });

  const logoMutation = useMutation({
    mutationFn: (input: { logo: File }) =>
      updateOrganizationLogo(organizationId!, input),
    onSuccess: (data) => {
      setOrganizationData(organizationId!, {
        organization: data.organization,
        membership: detail?.membership ?? null,
      });
      toast.success(dictionary.logoSuccess);
    },
    onError: (error) => {
      const message =
        getUpdateOrganizationLogoErrorStatus(error) === 400
          ? dictionary.errors.logoInvalid
          : dictionary.errors.generic;

      toast.error(message);
    },
  });

  const removeLogoMutation = useMutation({
    mutationFn: () => updateOrganization(organizationId!, { logo: null }),
    onSuccess: (data) => {
      setOrganizationData(organizationId!, {
        organization: data.organization,
        membership: detail?.membership ?? null,
      });
      toast.success(dictionary.logoSuccess);
    },
    onError: () => {
      toast.error(dictionary.errors.generic);
    },
  });

  const isSubmitting = form.formState.isSubmitting || mutation.isPending;
  const isLogoPending = logoMutation.isPending || removeLogoMutation.isPending;

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (file) {
      logoMutation.mutate({ logo: file });
    }
  }

  if (!organizationId) {
    return null;
  }

  if (isLoading) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <Spinner className="size-6" />
      </div>
    );
  }

  if (isError || !organization) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">
          {dictionary.errors.generic}
        </p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <h2 className="text-lg font-semibold">{dictionary.title}</h2>
      <div className="flex flex-col items-center gap-4 mb-4">
        <Avatar className="size-32">
          {organization.logo ? (
            <AvatarImage
              src={getStaticAssetUrl(organization.logo)}
              alt={dictionary.logo.alt}
            />
          ) : null}
          <AvatarFallback className="text-xl">
            {getInitials(organization)}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept={ORGANIZATION_LOGO_FILE_TYPES.join(",")}
            onChange={handleFileChange}
            disabled={!canEdit}
          />
          <Button
            className="w-32"
            type="button"
            variant="destructive"
            size="sm"
            disabled={isLogoPending || !canEdit || !organization.logo}
            onClick={() => setRemoveLogoOpen(true)}
          >
            <TrashIcon />
            {dictionary.logo.remove}
          </Button>
          <Button
            className="w-32"
            type="button"
            size="sm"
            disabled={isLogoPending || !canEdit}
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadIcon />
            {dictionary.logo.upload}
          </Button>
        </div>
      </div>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <FieldGroup className="gap-4">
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
                  autoComplete="organization"
                  aria-invalid={fieldState.invalid}
                  disabled={!canEdit}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <Controller
            name="description"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor={field.name}>
                  {dictionary.fields.description.label}
                </FieldLabel>
                <Textarea
                  {...field}
                  id={field.name}
                  placeholder={dictionary.fields.description.placeholder}
                  className="min-h-20"
                  disabled={!canEdit}
                />
              </Field>
            )}
          />
          <Field>
            <FieldLabel htmlFor="organization-form-slug">
              {dictionary.fields.slug.label}
            </FieldLabel>
            <Input
              id="organization-form-slug"
              value={organization.slug}
              disabled
            />
            <FieldDescription>{dictionary.fields.slug.hint}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="organization-form-role">
              {dictionary.fields.role.label}
            </FieldLabel>
            <Input
              id="organization-form-role"
              value={role ? dictionary.roles[role] : ""}
              disabled
              readOnly
            />
            {!canEdit && (
              <FieldDescription>{dictionary.memberHint}</FieldDescription>
            )}
          </Field>
          <div className="flex flex-col gap-2 md:flex-row md:justify-end">
            <Button
              type="submit"
              className="w-full md:w-32"
              disabled={isSubmitting || !canEdit || !form.formState.isDirty}
            >
              {isSubmitting ? dictionary.pending : dictionary.submit}
            </Button>
          </div>
        </FieldGroup>
      </form>
      <AlertDialog open={removeLogoOpen} onOpenChange={setRemoveLogoOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <TrashIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>{removeLogoConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {removeLogoConfirm.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeLogoMutation.isPending}>
              {removeLogoConfirm.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removeLogoMutation.isPending}
              onClick={() =>
                removeLogoMutation.mutate(undefined, {
                  onSuccess: () => setRemoveLogoOpen(false),
                })
              }
            >
              {removeLogoMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <TrashIcon />
              )}
              {removeLogoConfirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export { OrganizationForm };
