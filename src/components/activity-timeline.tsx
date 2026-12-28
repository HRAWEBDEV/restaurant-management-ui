"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { ChevronsDownIcon, HistoryIcon, RotateCwIcon } from "lucide-react";

import type { Dictionary as ActivityDictionary } from "@/internalization/dictionaries/activity/dictionary";
import { useDictionary } from "@/services/dictionary-context";
import { useDateFns } from "@/hooks/use-date-fns";
import { cn } from "@/lib/utils";
import { formatTemplate } from "@/lib/format-template";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  activityChangeMapSchema,
  getActivity,
  getActivityQueryKey,
  type ActivityChangeMap,
  type ActivityLog,
} from "@/services/activity-service";

/** Rows per fetch; the "load more" button only shows on a full page. */
const PAGE_SIZE = 20;

type ActivityTimelineProps = {
  entityType: string;
  entityId: string;
  /** The feed only queries while the host dialog is open. */
  enabled: boolean;
  /** The localized entity noun the row sentences are composed around. */
  entityLabel: string;
  /** Localized field labels for the diff rows; unknown fields stay raw. */
  fieldLabels?: Record<string, string>;
  className?: string;
};

/**
 * The activity feed for a single entity, paginated through the `before`
 * cursor with an accumulating "load more". Each row is composed on the
 * client from the structured fields (`action` + `actorLabel`) so the sentence
 * localizes; the engine's pre-rendered summary is the fallback for actions
 * the dictionary does not know yet, and the per-field `{ from, to }` diff
 * collapses under the row.
 */
function ActivityTimeline({
  entityType,
  entityId,
  enabled,
  entityLabel,
  fieldLabels,
  className,
}: ActivityTimelineProps) {
  const dictionary = useDictionary().activity;
  const dateFns = useDateFns();

  const query = useInfiniteQuery({
    queryKey: getActivityQueryKey({ entityType, entityId }),
    queryFn: ({ pageParam }) =>
      getActivity({
        entityType,
        entityId,
        before: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => {
      const rows = lastPage.activity;

      return rows.length > 0
        ? (rows[rows.length - 1]?.id ?? undefined)
        : undefined;
    },
    enabled,
  });

  const rows = query.data?.pages.flatMap((page) => page.activity) ?? [];
  const isPageFull =
    (query.data?.pages.at(-1)?.activity.length ?? 0) >= PAGE_SIZE;

  if (query.isPending) {
    return (
      <div className={cn("flex flex-1 flex-col gap-4 p-6", className)}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className={cn("flex flex-1 flex-col p-6", className)}>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HistoryIcon />
            </EmptyMedia>
            <EmptyTitle>{dictionary.error}</EmptyTitle>
            <EmptyDescription>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
              >
                <RotateCwIcon />
                {dictionary.retry}
              </Button>
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className={cn("flex flex-1 flex-col p-6", className)}>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HistoryIcon />
            </EmptyMedia>
            <EmptyTitle>{dictionary.empty}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col overflow-hidden", className)}
    >
      <ol className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        {rows.map((row) => (
          <ActivityRow
            key={row.id}
            row={row}
            entityLabel={entityLabel}
            fieldLabels={fieldLabels}
            dictionary={dictionary}
            dateFns={dateFns}
          />
        ))}
      </ol>
      {isPageFull && query.hasNextPage ? (
        <div className="shrink-0 border-t p-3">
          <Button
            variant="outline"
            className="w-full"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? <Spinner /> : null}
            {dictionary.loadMore}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

type ActivityRowProps = {
  row: ActivityLog;
  entityLabel: string;
  fieldLabels?: Record<string, string>;
  dictionary: ActivityDictionary;
  dateFns: ReturnType<typeof useDateFns>;
};

function ActivityRow({
  row,
  entityLabel,
  fieldLabels,
  dictionary,
  dateFns,
}: ActivityRowProps) {
  // Composed sentence when the dictionary knows the action; the engine's
  // write-time summary (English) as the forward-compat fallback.
  const actionTemplate =
    dictionary.actions[row.action as keyof typeof dictionary.actions];
  const text =
    actionTemplate !== undefined
      ? formatTemplate(actionTemplate, {
          actor: row.actorLabel,
          entity: entityLabel,
        })
      : row.summary;

  const createdAt = dateFns.parseISO(row.createdAt);
  const relativeTime = dateFns.formatDistanceToNow(createdAt, {
    addSuffix: true,
  });

  // The wire value is jsonb — the service keeps it `unknown`, so the diff
  // renders only when it matches the writer's per-field `{ from, to }` shape.
  const parsedChanges = activityChangeMapSchema.safeParse(row.changes);
  const changes: ActivityChangeMap | null = parsedChanges.success
    ? parsedChanges.data
    : null;

  const changeEntries = Object.entries(changes ?? {});

  return (
    <li className="relative border-s ps-5 pb-5 last:pb-0">
      <span
        aria-hidden
        className="absolute start-0 top-1.5 size-2.5 -translate-x-1/2 rounded-full bg-muted-foreground/40 rtl:translate-x-1/2"
      />
      <p className="text-sm leading-6">{text}</p>
      <time className="text-xs text-muted-foreground">{relativeTime}</time>
      {changeEntries.length > 0 ? (
        <Collapsible className="mt-1.5">
          <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">
            <ChevronsDownIcon className="size-3.5" />
            {dictionary.changes.toggle}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <dl className="mt-2 space-y-1 rounded-md bg-muted/50 p-3 text-xs">
              {changeEntries.map(([field, change]) => (
                <div key={field} className="flex items-baseline gap-2">
                  <dt className="shrink-0 font-medium">
                    {fieldLabels?.[field] ?? field}
                  </dt>
                  <dd className="min-w-0 flex-1 truncate">
                    <span className="text-muted-foreground line-through">
                      {formatChangeValue(change.from, dictionary)}
                    </span>
                    <span className="inline-block rtl:rotate-180 mx-1 text-muted-foreground">
                      →
                    </span>
                    <span>{formatChangeValue(change.to, dictionary)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </li>
  );
}

function formatChangeValue(
  value: unknown,
  dictionary: ActivityDictionary,
): string {
  if (value === null || value === undefined) {
    return dictionary.values.empty;
  }

  if (typeof value === "boolean") {
    return value ? dictionary.values.true : dictionary.values.false;
  }

  if (typeof value === "string") {
    return value;
  }

  return JSON.stringify(value);
}

export type { ActivityTimelineProps };
export { ActivityTimeline, formatChangeValue };
