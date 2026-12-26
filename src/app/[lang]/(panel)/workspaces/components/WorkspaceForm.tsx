"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2Icon, LogOutIcon } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { getCurrencies } from "@/lib/currencies";
import type { CurrencyOption } from "@/lib/currencies";
import { cn } from "@/lib/utils";
import { useLocale } from "@/internalization/locale-context";
import { useDictionary } from "@/services/dictionary-context";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import { Button } from "@/components/ui/button";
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

import { createWorkspaceInfoFormSchema } from "../schemas/workspace-info-schema";
import type { WorkspaceInfoFormValues } from "../schemas/workspace-info-schema";
import {
  WORKSPACES_PATH,
  createWorkspace,
  getCreateWorkspaceErrorStatus,
  getLeaveWorkspaceErrorStatus,
  getUpdateWorkspaceErrorStatus,
  getWorkspace,
  leaveWorkspace,
  updateWorkspace,
} from "../services/workspace-service";
import type {
  GetWorkspaceWithMembershipResponse,
  GetWorkspacesResponse,
  PanelWorkspace,
} from "../services/workspace-service";

type WorkspaceFormProps = {
  /** The workspace to edit, or `null` to create a new workspace. */
  workspaceId: string | null;
  /** Called after a new workspace was created and the switch started. */
  onCreated?: () => void;
} & React.ComponentProps<"div">;

function toFormValues(
  workspace: PanelWorkspace | null,
): WorkspaceInfoFormValues {
  return {
    name: workspace?.name ?? "",
    description: workspace?.description ?? "",
    currency: workspace?.currency ?? "",
  };
}

/**
 * An empty description means "cleared" and is sent as `null` to the engine.
 * An empty currency means "leave the stored currency untouched" and is
 * omitted. Shared by both modes — the create and update bodies accept the
 * same shape.
 */
function toWorkspaceInfoBody(values: WorkspaceInfoFormValues) {
  return {
    name: values.name,
    description: values.description ? values.description : null,
    ...(values.currency ? { currency: values.currency } : {}),
  };
}

function WorkspaceForm({
  workspaceId,
  onCreated,
  className,
  ...props
}: WorkspaceFormProps) {
  const { shared } = useDictionary();
  const dictionary = shared.workspace;
  const { locale } = useLocale();
  const { activeOrganization, switchToWorkspace } = useActiveWorkspace();
  const { canOrganization, hasPermission } = usePermissions();
  const isCreateMode = workspaceId === null;
  const organizationId = activeOrganization?.id ?? null;
  const queryClient = useQueryClient();
  const [leaveOpen, setLeaveOpen] = useState(false);

  const {
    data: detail,
    isLoading,
    isError,
  } = useQuery({
    queryKey: [WORKSPACES_PATH, workspaceId],
    queryFn: () => getWorkspace(workspaceId!),
    enabled: workspaceId !== null,
  });

  const workspace = detail?.workspace ?? null;

  // `effectiveRole` mirrors the engine's `effectiveWorkspaceRole` (only used
  // for the read-only role display); editability comes from the permission
  // checks below. The form only edits the active workspace, so `canWorkspace`
  // resolves against the active workspace's role held by PermissionsProvider.
  const isOrganizationOwner = detail?.membership?.role === "owner";
  const workspaceRole = detail?.workspaceMembership?.role ?? null;
  const effectiveRole = workspaceRole ?? (isOrganizationOwner ? "admin" : null);
  const canCreate = canOrganization("workspace:create");
  const canEdit = effectiveRole
    ? hasPermission("workspace", "workspace:update", effectiveRole)
    : false;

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
      createWorkspaceInfoFormSchema({
        nameRequired: dictionary.messages.nameRequired,
        nameTooLong: dictionary.messages.nameTooLong,
        currencyInvalid: dictionary.messages.currencyInvalid,
      }),
    [dictionary],
  );

  const form = useForm<WorkspaceInfoFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(isCreateMode ? null : workspace),
    resetOptions: { keepDirtyValues: true },
  });

  const setWorkspaceData = (
    id: string,
    data: GetWorkspaceWithMembershipResponse,
  ) => {
    queryClient.setQueryData([WORKSPACES_PATH, id], data);
    queryClient.setQueryData<GetWorkspacesResponse>(
      [WORKSPACES_PATH],
      (previous) =>
        previous
          ? {
              workspaces: previous.workspaces.map((item) =>
                item.workspace.id === id && data.workspace
                  ? { ...item, workspace: data.workspace }
                  : item,
              ),
            }
          : previous,
    );
  };

  const mutation = useMutation({
    mutationFn: (values: WorkspaceInfoFormValues) =>
      isCreateMode
        ? createWorkspace({
            organizationId: organizationId!,
            ...toWorkspaceInfoBody(values),
          })
        : updateWorkspace(workspaceId!, toWorkspaceInfoBody(values)),
    onSuccess: async (data) => {
      if (isCreateMode) {
        toast.success(dictionary.createSuccess);

        // Refresh the list first so the new workspace shows up in the
        // switcher; the switch itself falls back to the created workspace
        // in case the refetched list has not propagated yet.
        await queryClient.invalidateQueries({ queryKey: [WORKSPACES_PATH] });

        if (data.workspace && activeOrganization) {
          switchToWorkspace(activeOrganization.id, data.workspace.id, {
            organization: activeOrganization,
            workspace: data.workspace,
          });
        }

        onCreated?.();
        return;
      }

      setWorkspaceData(workspaceId!, {
        workspace: data.workspace,
        organization: detail?.organization ?? null,
        membership: detail?.membership ?? null,
        workspaceMembership: detail?.workspaceMembership ?? null,
      });
      toast.success(dictionary.success);
    },
    onError: (error) => {
      const status = isCreateMode
        ? getCreateWorkspaceErrorStatus(error)
        : getUpdateWorkspaceErrorStatus(error);
      const messages = isCreateMode
        ? dictionary.createErrors
        : dictionary.errors;

      const message =
        status === 400
          ? messages.invalid
          : status === 403
            ? messages.forbidden
            : status === 404
              ? messages.notFound
              : messages.generic;

      toast.error(message);
    },
  });

  const leaveMutation = useMutation({
    mutationFn: () => leaveWorkspace(workspaceId!),
    onSuccess: async () => {
      toast.success(dictionary.leave.success);

      // The detail and members caches belong to a membership that no longer
      // exists; drop them and refetch the list so the left workspace
      // disappears, then fall back to another workspace of the organization.
      queryClient.removeQueries({ queryKey: [WORKSPACES_PATH, workspaceId] });
      await queryClient.invalidateQueries({ queryKey: [WORKSPACES_PATH] });

      const list = queryClient.getQueryData<GetWorkspacesResponse>([
        WORKSPACES_PATH,
      ]);
      const next = list?.workspaces.find(
        (item) => item.workspace.organizationId === organizationId,
      );

      if (next && activeOrganization) {
        switchToWorkspace(activeOrganization.id, next.workspace.id, {
          organization: activeOrganization,
          workspace: next.workspace,
        });
      }
    },
    onError: (error) => {
      const status = getLeaveWorkspaceErrorStatus(error);
      const message =
        status === 403
          ? dictionary.leave.errors.forbidden
          : status === 404
            ? dictionary.leave.errors.notFound
            : dictionary.leave.errors.generic;

      toast.error(message);
    },
  });

  const isSubmitting = form.formState.isSubmitting || mutation.isPending;

  if (isCreateMode) {
    if (!organizationId || !canCreate) {
      return null;
    }
  } else {
    if (isLoading) {
      return (
        <div className={cn("flex justify-center py-8", className)} {...props}>
          <Spinner className="size-6" />
        </div>
      );
    }

    if (isError || !workspace) {
      return (
        <div className={cn("flex justify-center py-8", className)} {...props}>
          <p className="text-sm text-muted-foreground">
            {dictionary.errors.generic}
          </p>
        </div>
      );
    }
  }

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <h2 className="text-lg font-semibold">
        {isCreateMode ? dictionary.createTitle : dictionary.title}
      </h2>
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
                  aria-invalid={fieldState.invalid}
                  disabled={!isCreateMode && !canEdit}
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
                  disabled={!isCreateMode && !canEdit}
                />
              </Field>
            )}
          />
          <Controller
            name="currency"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  {dictionary.fields.currency.label}
                </FieldLabel>
                <Combobox
                  items={currencyItems}
                  value={field.value || null}
                  onValueChange={(value) => field.onChange(value ?? "")}
                >
                  <ComboboxInput
                    id={field.name}
                    placeholder={dictionary.fields.currency.placeholder}
                    aria-invalid={fieldState.invalid}
                    showClear
                    disabled={!isCreateMode && !canEdit}
                  />
                  <ComboboxContent>
                    <ComboboxList>
                      {(option: CurrencyOption) => (
                        <ComboboxItem key={option.code} value={option.code}>
                          {option.label}
                        </ComboboxItem>
                      )}
                    </ComboboxList>
                    <ComboboxEmpty>
                      {dictionary.fields.currency.notFound}
                    </ComboboxEmpty>
                  </ComboboxContent>
                </Combobox>
                {isCreateMode && (
                  <FieldDescription>
                    {dictionary.fields.currency.hint}
                  </FieldDescription>
                )}
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          {!isCreateMode && workspace && (
            <>
              <Field>
                <FieldLabel htmlFor="workspace-form-slug">
                  {dictionary.fields.slug.label}
                </FieldLabel>
                <Input
                  id="workspace-form-slug"
                  value={workspace.slug}
                  disabled
                  readOnly
                />
                <FieldDescription>
                  {dictionary.fields.slug.hint}
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="workspace-form-role">
                  {dictionary.fields.role.label}
                </FieldLabel>
                <Input
                  id="workspace-form-role"
                  value={effectiveRole ? dictionary.roles[effectiveRole] : ""}
                  disabled
                  readOnly
                />
                {!canEdit && (
                  <FieldDescription>{dictionary.memberHint}</FieldDescription>
                )}
              </Field>
            </>
          )}
          <div className="flex flex-col gap-2 md:flex-row md:justify-between">
            {!isCreateMode && detail?.workspaceMembership ? (
              <Button
                type="button"
                variant="destructive"
                className="w-full md:w-32 order-1"
                disabled={leaveMutation.isPending}
                onClick={() => setLeaveOpen(true)}
              >
                <LogOutIcon />
                {dictionary.leave.button}
              </Button>
            ) : (
              <div></div>
            )}
            <Button
              type="submit"
              className="w-full md:w-32 md:order-2"
              disabled={
                isSubmitting ||
                (!isCreateMode && (!canEdit || !form.formState.isDirty))
              }
            >
              {isSubmitting
                ? isCreateMode
                  ? dictionary.createPending
                  : dictionary.pending
                : isCreateMode
                  ? dictionary.createSubmit
                  : dictionary.submit}
            </Button>
          </div>
        </FieldGroup>
      </form>
      <AlertDialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <LogOutIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>
              {dictionary.leave.confirm.title}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dictionary.leave.confirm.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={leaveMutation.isPending}>
              {dictionary.leave.confirm.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={leaveMutation.isPending}
              onClick={() =>
                leaveMutation.mutate(undefined, {
                  onSuccess: () => setLeaveOpen(false),
                })
              }
            >
              {leaveMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <LogOutIcon />
              )}
              {dictionary.leave.confirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export { WorkspaceForm };
export type { WorkspaceFormProps };
