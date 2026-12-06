"use client";

import { LogOutIcon, MonitorSmartphoneIcon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useDateFns } from "@/hooks/use-date-fns";
import { useLocale } from "@/internalization/locale-context";
import { useDictionary } from "@/services/dictionary-context";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import {
  LIST_SESSIONS_PATH,
  getListSessionsErrorStatus,
  getRevokeSessionErrorStatus,
  listSessions,
  revokeSession,
  type AuthSession,
} from "@/app/[lang]/(panel)/user/services/user-service";

import { describeUserAgent } from "./describe-user-agent";

type DevicesListProps = React.ComponentProps<"div">;

type DevicesErrors = Record<"invalid" | "forbidden" | "notFound" | "generic", string>;

function getRevokeErrorMessage(
  status: number | null,
  errors: DevicesErrors,
): string {
  if (status === 400) return errors.invalid;
  if (status === 401) return errors.forbidden;
  if (status === 404) return errors.notFound;

  return errors.generic;
}

function SessionCard({ session }: { session: AuthSession }) {
  const { settings } = useDictionary();
  const devices = settings.devices;
  const dateFns = useDateFns();
  const queryClient = useQueryClient();

  const revokeMutation = useMutation({
    mutationFn: () => revokeSession({ id: session.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LIST_SESSIONS_PATH] });
      toast.success(devices.revokeSuccess);
    },
    onError: (error) => {
      toast.error(
        getRevokeErrorMessage(
          getRevokeSessionErrorStatus(error),
          devices.errors,
        ),
      );
    },
  });

  const { browser, os } = describeUserAgent(session.userAgent);
  const deviceName =
    browser && os
      ? `${browser} · ${os}`
      : (browser ?? os ?? devices.unknownDevice);

  const dateFormat = { locale: dateFns.locale } as const;

  return (
    <div
      role="listitem"
      className="flex items-center gap-3 rounded-lg border bg-card p-4"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
        <MonitorSmartphoneIcon className="size-5 text-muted-foreground" />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">{deviceName}</span>
        <span className="truncate text-xs text-muted-foreground">
          {devices.signedIn}{" "}
          {dateFns.format(
            dateFns.parseISO(session.createdAt),
            "d MMMM yyyy",
            dateFormat,
          )}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {devices.expires}{" "}
          {dateFns.format(
            dateFns.parseISO(session.expiresAt),
            "d MMMM yyyy",
            dateFormat,
          )}
          {session.ipAddress ? ` · ${session.ipAddress}` : ""}
        </span>
      </div>
      <div className="ms-auto flex shrink-0 items-center gap-2">
        {session.isCurrent ? (
          <Badge variant="secondary">{devices.current}</Badge>
        ) : (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={devices.revoke}
                  disabled={revokeMutation.isPending}
                  onClick={() => revokeMutation.mutate()}
                >
                  {revokeMutation.isPending ? (
                    <Spinner className="size-4" />
                  ) : (
                    <LogOutIcon />
                  )}
                </Button>
              }
            />
            <TooltipContent>{devices.revoke}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

function DevicesList({ className, ...props }: DevicesListProps) {
  const { settings } = useDictionary();
  const devices = settings.devices;
  const { tag: localeTag } = useLocale();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: [LIST_SESSIONS_PATH],
    queryFn: listSessions,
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
      getListSessionsErrorStatus(error) === 401
        ? devices.errors.forbidden
        : devices.loadError;

    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
    );
  }

  const sessions = data?.sessions ?? [];

  if (sessions.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 py-8 text-center",
          className,
        )}
        {...props}
      >
        <MonitorSmartphoneIcon className="size-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{devices.empty}</p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{devices.title}</h2>
        <Badge variant="secondary" className="tabular-nums">
          {new Intl.NumberFormat(localeTag).format(sessions.length)}
        </Badge>
      </div>
      <div className="flex flex-col gap-3" role="list">
        {sessions.map((session) => (
          <SessionCard key={session.id} session={session} />
        ))}
      </div>
    </div>
  );
}

export { DevicesList };
export type { DevicesListProps };
