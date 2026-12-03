"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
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
  getUpdateWorkspaceErrorStatus,
  getWorkspace,
  updateWorkspace,
} from "../services/workspace-service";
import type {
  GetWorkspaceWithMembershipResponse,
  GetWorkspacesResponse,
  PanelWorkspace,
} from "../services/workspace-service";

function toFormValues(
  workspace: PanelWorkspace | null,
): WorkspaceInfoFormValues {
  return {
    name: workspace?.name ?? "",
    description: workspace?.description ?? "",
  };
}

/** An empty description means "cleared" and is sent as `null` to the engine. */
function toUpdateWorkspaceInfoBody(values: WorkspaceInfoFormValues) {
  return {
    name: values.name,
    description: values.description ? values.description : null,
  };
}

function WorkspaceForm({ className, ...props }: React.ComponentProps<"div">) {
  const { shared } = useDictionary();
  const dictionary = shared.workspace;
  const { activeWorkspace } = useActiveWorkspace();
  const workspaceId = activeWorkspace?.id ?? null;
  const queryClient = useQueryClient();

  const { data: detail, isLoading, isError } = useQuery({
    queryKey: [WORKSPACES_PATH, workspaceId],
    queryFn: () => getWorkspace(workspaceId!),
    enabled: workspaceId !== null,
  });

  const workspace = detail?.workspace ?? activeWorkspace;

  // Mirrors the engine's `effectiveWorkspaceRole`: organization owners hold
  // the workspace admin role implicitly on every workspace of their
  // organization.
  const isOrganizationOwner = detail?.membership?.role === "owner";
  const workspaceRole = detail?.workspaceMembership?.role ?? null;
  const effectiveRole = workspaceRole ?? (isOrganizationOwner ? "admin" : null);
  const canEdit = workspaceRole === "admin" || isOrganizationOwner;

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
    values: toFormValues(workspace ?? null),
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
      updateWorkspace(workspaceId!, toUpdateWorkspaceInfoBody(values)),
    onSuccess: (data) => {
      setWorkspaceData(workspaceId!, {
        workspace: data.workspace,
        organization: detail?.organization ?? null,
        membership: detail?.membership ?? null,
        workspaceMembership: detail?.workspaceMembership ?? null,
      });
      toast.success(dictionary.success);
    },
    onError: (error) => {
      const status = getUpdateWorkspaceErrorStatus(error);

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

  const isSubmitting = form.formState.isSubmitting || mutation.isPending;

  if (!workspaceId) {
    return null;
  }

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

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <h2 className="text-lg font-semibold">{dictionary.title}</h2>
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
            <FieldLabel htmlFor="workspace-form-slug">
              {dictionary.fields.slug.label}
            </FieldLabel>
            <Input
              id="workspace-form-slug"
              value={workspace.slug}
              disabled
              readOnly
            />
            <FieldDescription>{dictionary.fields.slug.hint}</FieldDescription>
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
    </div>
  );
}

export { WorkspaceForm };
