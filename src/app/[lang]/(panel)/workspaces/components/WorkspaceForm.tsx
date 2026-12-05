"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { useWorkspaces } from "@/app/[lang]/(panel)/workspaces/services/workspace-context";
import { cn } from "@/lib/utils";
import { useDictionary } from "@/services/dictionary-context";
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

import { createWorkspaceInfoFormSchema } from "../schemas/workspace-info-schema";
import type { WorkspaceInfoFormValues } from "../schemas/workspace-info-schema";
import {
  WORKSPACES_PATH,
  createWorkspace,
  getCreateWorkspaceErrorStatus,
  getUpdateWorkspaceErrorStatus,
  getWorkspace,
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
  };
}

/**
 * An empty description means "cleared" and is sent as `null` to the engine.
 * Shared by both modes — the create and update bodies accept the same shape.
 */
function toWorkspaceInfoBody(values: WorkspaceInfoFormValues) {
  return {
    name: values.name,
    description: values.description ? values.description : null,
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
  const { activeOrganization, switchToWorkspace } = useActiveWorkspace();
  const { workspaces } = useWorkspaces();
  const isCreateMode = workspaceId === null;
  const organizationId = activeOrganization?.id ?? null;
  const queryClient = useQueryClient();

  const { data: detail, isLoading, isError } = useQuery({
    queryKey: [WORKSPACES_PATH, workspaceId],
    queryFn: () => getWorkspace(workspaceId!),
    enabled: workspaceId !== null,
  });

  const workspace = detail?.workspace ?? null;

  // Mirrors the engine's `effectiveWorkspaceRole`: organization owners hold
  // the workspace admin role implicitly on every workspace of their
  // organization.
  const isOrganizationOwner = detail?.membership?.role === "owner";
  const workspaceRole = detail?.workspaceMembership?.role ?? null;
  const effectiveRole = workspaceRole ?? (isOrganizationOwner ? "admin" : null);
  const canEdit = workspaceRole === "admin" || isOrganizationOwner;

  // Create permission mirrors the engine's `workspace:create` rule: only
  // organization owners and admins may create workspaces. The role comes
  // from the cached workspaces list — every membership row of the active
  // organization carries it.
  const activeOrganizationRole = workspaces?.find(
    (item) => item.organization.id === organizationId,
  )?.member.role;
  const canCreate =
    activeOrganizationRole === "owner" || activeOrganizationRole === "admin";

  const schema = useMemo(
    () =>
      createWorkspaceInfoFormSchema({
        nameRequired: dictionary.messages.nameRequired,
        nameTooLong: dictionary.messages.nameTooLong,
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
                  <FieldDescription>
                    {dictionary.memberHint}
                  </FieldDescription>
                )}
              </Field>
            </>
          )}
          <div className="flex flex-col gap-2 md:flex-row md:justify-end">
            <Button
              type="submit"
              className="w-full md:w-32"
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
    </div>
  );
}

export { WorkspaceForm };
export type { WorkspaceFormProps };
