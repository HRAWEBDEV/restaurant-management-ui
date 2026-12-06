"use client";

import { useMemo, useState } from "react";
import { MailPlusIcon, XIcon } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useDateFns } from "@/hooks/use-date-fns";
import { useDictionary } from "@/services/dictionary-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import {
  ORGANIZATION_INVITATIONS_PATH,
  getOrganizationInvitations,
  getRevokeInviteErrorStatus,
  getSendInviteErrorStatus,
  revokeInvite,
  sendInvite,
} from "@/app/[lang]/(panel)/user/services/invitation-service";
import type { OrganizationInvitationWithRelations } from "@/app/[lang]/(panel)/user/services/invitation-service";
import { cn } from "@/lib/utils";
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
import { Spinner } from "@/components/ui/spinner";

import {
  createInviteUserFormSchema,
} from "../schemas/invite-user-schema";
import type { InviteUserFormValues } from "../schemas/invite-user-schema";

const PENDING_QUERY_KEY = ORGANIZATION_INVITATIONS_PATH;

function getInviteActionMessage(
  status: number | null,
  errors: Record<
    "invalid" | "forbidden" | "conflict" | "notFound" | "generic",
    string
  >,
): string {
  if (status === 400) return errors.invalid;
  if (status === 403) return errors.forbidden;
  if (status === 404) return errors.notFound;
  if (status === 409) return errors.conflict;

  return errors.generic;
}

function PendingInvitation({
  entry,
  className,
}: {
  entry: OrganizationInvitationWithRelations;
  className?: string;
}) {
  const { shared } = useDictionary();
  const invite = shared.organization.members.invite;
  const dateFns = useDateFns();
  const queryClient = useQueryClient();
  const { canOrganization } = usePermissions();
  const canRevoke = canOrganization("organization:invitation:revoke");

  const cancelMutation = useMutation({
    mutationFn: () => revokeInvite(entry.invitation.id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [PENDING_QUERY_KEY],
      });
      toast.success(invite.cancelSuccess);
    },
    onError: (error) => {
      toast.error(
        getInviteActionMessage(
          getRevokeInviteErrorStatus(error),
          invite.errors,
        ),
      );
    },
  });

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border bg-card p-3",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium" dir="ltr">
          {entry.invitation.invitedUserEmail}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {invite.invitedByLabel}: {entry.invitedByUser.firstName}{" "}
          {entry.invitedByUser.lastName}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {invite.expiresLabel}:{" "}
          {dateFns.format(
            dateFns.parseISO(entry.invitation.expiresAt),
            "d MMMM yyyy",
            { locale: dateFns.locale },
          )}
        </span>
      </div>
      {canRevoke ? (
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          disabled={cancelMutation.isPending}
          onClick={() => cancelMutation.mutate()}
        >
          {cancelMutation.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <XIcon />
          )}
          {invite.cancelButton}
        </Button>
      ) : null}
    </div>
  );
}

function InviteUsersDialog({ organizationId }: { organizationId: string }) {
  const { shared } = useDictionary();
  const invite = shared.organization.members.invite;
  const { canOrganization } = usePermissions();
  const canReadInvitations = canOrganization("organization:invitation:read");
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const inviteUserFormSchema = useMemo(
    () =>
      createInviteUserFormSchema({
        emailRequired: invite.errors.invalid,
        emailInvalid: invite.errors.invalid,
        emailTooLong: invite.errors.invalid,
      }),
    [invite.errors.invalid],
  );

  const form = useForm<InviteUserFormValues>({
    resolver: zodResolver(inviteUserFormSchema),
    defaultValues: { email: "" },
  });

  const pendingQuery = useQuery({
    queryKey: [PENDING_QUERY_KEY, organizationId, "pending"],
    queryFn: () => getOrganizationInvitations({ status: "pending" }),
    enabled: open && organizationId !== null && canReadInvitations,
  });

  const sendMutation = useMutation({
    mutationFn: (values: InviteUserFormValues) =>
      sendInvite({ invitedUserEmail: values.email }),
    onSuccess: () => {
      form.reset();
      queryClient.invalidateQueries({
        queryKey: [PENDING_QUERY_KEY, organizationId, "pending"],
      });
      toast.success(invite.inviteSuccess);
    },
    onError: (error) => {
      toast.error(
        getInviteActionMessage(
          getSendInviteErrorStatus(error),
          invite.errors,
        ),
      );
    },
  });

  const isPending = sendMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size="sm" aria-label={invite.button}>
            <MailPlusIcon />
            {invite.button}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 px-6 pt-6">
          <DialogTitle>{invite.dialogTitle}</DialogTitle>
          <DialogDescription>{invite.dialogDescription}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col gap-4"
          onSubmit={form.handleSubmit((values) => sendMutation.mutate(values))}
        >
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto px-6 py-6">
            <Controller
              name="email"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>
                    {invite.emailLabel}
                  </FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    type="email"
                    dir="ltr"
                    placeholder={invite.emailPlaceholder}
                    autoComplete="email"
                    aria-invalid={fieldState.invalid}
                    disabled={isPending}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            {canReadInvitations ? (
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-semibold">{invite.pendingTitle}</h3>
                {pendingQuery.isLoading ? (
                  <div className="flex justify-center py-4">
                    <Spinner className="size-5" />
                  </div>
                ) : pendingQuery.isError ? (
                  <p className="text-sm text-muted-foreground">
                    {invite.pendingError}
                  </p>
                ) : (pendingQuery.data?.invitations.length ?? 0) === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {invite.pendingEmpty}
                  </p>
                ) : (
                  pendingQuery.data?.invitations.map((entry) => (
                    <PendingInvitation key={entry.invitation.id} entry={entry} />
                  ))
                )}
              </div>
            ) : null}
          </div>
          <div className="shrink-0 px-6 pb-6">
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? <Spinner className="size-4" /> : null}
              {invite.send}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { InviteUsersDialog };
export type { InviteUserFormValues };
