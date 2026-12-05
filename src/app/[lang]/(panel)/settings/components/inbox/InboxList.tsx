"use client";

import { InboxIcon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useDateFns } from "@/hooks/use-date-fns";
import { useLocale } from "@/internalization/locale-context";
import { useDictionary } from "@/services/dictionary-context";
import { getStaticAssetUrl } from "@/lib/static-url";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

import { WORKSPACES_PATH } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import {
  INVITATIONS_PATH,
  acceptInvite,
  getAcceptInviteErrorStatus,
  getMyInvitations,
  getMyInvitationsErrorStatus,
  type OrganizationInvitationWithRelations,
} from "@/app/[lang]/(panel)/user/services/invitation-service";

type InboxListProps = React.ComponentProps<"div">;
type InboxErrors = Record<
  "invalid" | "forbidden" | "notFound" | "conflict" | "generic",
  string
>;

function getAcceptMessage(
  status: number | null,
  errors: InboxErrors,
): string {
  if (status === 400) return errors.invalid;
  if (status === 403) return errors.forbidden;
  if (status === 404) return errors.notFound;
  if (status === 409) return errors.conflict;

  return errors.generic;
}

function InvitationCard({
  entry,
}: {
  entry: OrganizationInvitationWithRelations;
}) {
  const { settings } = useDictionary();
  const inbox = settings.inbox;
  const dateFns = useDateFns();
  const queryClient = useQueryClient();

  const acceptMutation = useMutation({
    mutationFn: () =>
      acceptInvite({
        organizationId: entry.organization.id,
        invitationId: entry.invitation.id,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [INVITATIONS_PATH] });
      queryClient.invalidateQueries({ queryKey: [WORKSPACES_PATH] });
      toast.success(inbox.success);
    },
    onError: (error) => {
      toast.error(
        getAcceptMessage(
          getAcceptInviteErrorStatus(error),
          inbox.errors,
        ),
      );
    },
  });

  const { organization, invitedByUser } = entry;

  return (
    <div
      role="listitem"
      className="flex items-center gap-3 rounded-lg border bg-card p-4"
    >
      <Avatar className="size-10">
        {organization.logo ? (
          <AvatarImage
            src={getStaticAssetUrl(organization.logo)}
            alt={organization.name}
          />
        ) : null}
        <AvatarFallback>{organization.name.trim().charAt(0)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">
          {organization.name}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {inbox.invitedBy} {invitedByUser.firstName} {invitedByUser.lastName}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {inbox.expires}{" "}
          {dateFns.format(dateFns.parseISO(entry.invitation.expiresAt), "d MMMM yyyy", {
            locale: dateFns.locale,
          })}
        </span>
      </div>
      <div className="ms-auto shrink-0">
        <Button
          size="sm"
          disabled={acceptMutation.isPending}
          onClick={() => acceptMutation.mutate()}
        >
          {acceptMutation.isPending ? inbox.accepting : inbox.accept}
        </Button>
      </div>
    </div>
  );
}

function InboxList({ className, ...props }: InboxListProps) {
  const { settings } = useDictionary();
  const inbox = settings.inbox;
  const { tag: localeTag } = useLocale();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: [INVITATIONS_PATH, "pending"],
    queryFn: () => getMyInvitations({ status: "pending" }),
  });

  if (isLoading) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <Spinner className="size-6" />
      </div>
    );
  }

  if (isError) {
    const message =
      getMyInvitationsErrorStatus(error) === 401
        ? inbox.errors.forbidden
        : inbox.loadError;

    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
    );
  }

  const entries = data?.invitations ?? [];

  if (entries.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 py-8 text-center",
          className,
        )}
        {...props}
      >
        <InboxIcon className="size-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{inbox.empty}</p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{inbox.title}</h2>
        <Badge variant="secondary" className="tabular-nums">
          {new Intl.NumberFormat(localeTag).format(entries.length)}
        </Badge>
      </div>
      <div className="flex flex-col gap-3" role="list">
        {entries.map((entry) => (
          <InvitationCard key={entry.invitation.id} entry={entry} />
        ))}
      </div>
    </div>
  );
}

export { InboxList };
export type { InboxListProps };
