"use client";

import * as React from "react";
import {
  CheckIcon,
  CircleCheckIcon,
  PencilIcon,
  UsersIcon,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";

import { useDateFns } from "@/hooks/use-date-fns";
import { cn } from "@/lib/utils";
import { useDictionary } from "@/services/dictionary-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useWorkspaces } from "../services/workspace-context";
import type { GetWorkspacesResponse } from "../services/workspace-service";
import { WorkspaceForm } from "./WorkspaceForm";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";

type WorkspaceListItem = GetWorkspacesResponse["workspaces"][number];
type OrganizationFilterValue = "all" | string;

type OrganizationFilterOption = {
  value: OrganizationFilterValue;
  label: string;
};

const ORGANIZATION_FILTER_ALL: OrganizationFilterValue = "all";

function getAllOption(allLabel: string): OrganizationFilterOption {
  return { value: ORGANIZATION_FILTER_ALL, label: allLabel };
}

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, WorkspaceListItem>();
const EMPTY_WORKSPACES: WorkspaceListItem[] = [];

function WorkspaceNameCell({ item }: { item: WorkspaceListItem }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate font-medium">{item.workspace.name}</span>
      {item.workspace.description ? (
        <span className="truncate text-xs text-muted-foreground">
          {item.workspace.description}
        </span>
      ) : null}
    </div>
  );
}

function WorkspaceSlugCell({ item }: { item: WorkspaceListItem }) {
  return (
    <span className="text-muted-foreground" dir="ltr">
      {item.workspace.slug}
    </span>
  );
}

function WorkspaceCreatedAtCell({ createdAt }: { createdAt: string }) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(createdAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function EditWorkspaceAction({
  workspaceId,
  editLabel,
  dialogTitle,
}: {
  workspaceId: string;
  editLabel: string;
  dialogTitle: string;
}) {
  const [isOpen, setIsOpen] = React.useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={editLabel}
              onClick={() => setIsOpen(true)}
            >
              <PencilIcon />
            </Button>
          }
        />
        <TooltipContent>{editLabel}</TooltipContent>
      </Tooltip>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="sr-only shrink-0">
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-6">
          <WorkspaceForm workspaceId={workspaceId} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SetActiveWorkspaceAction({
  workspaceId,
  organizationId,
  setActiveLabel,
  activeLabel,
}: {
  workspaceId: string;
  organizationId: string;
  setActiveLabel: string;
  activeLabel: string;
}) {
  const { activeWorkspace, switchToWorkspace } = useActiveWorkspace();
  const isActive = activeWorkspace?.id === workspaceId;

  if (isActive) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="secondary"
              size="icon-sm"
              aria-label={activeLabel}
              disabled
            >
              <CheckIcon className="text-primary" />
            </Button>
          }
        />
        <TooltipContent>{activeLabel}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={setActiveLabel}
            onClick={() => switchToWorkspace(organizationId, workspaceId)}
          >
            <CircleCheckIcon />
          </Button>
        }
      />
      <TooltipContent>{setActiveLabel}</TooltipContent>
    </Tooltip>
  );
}

function ViewWorkspaceMembersAction({
  workspaceId,
  label,
}: {
  workspaceId: string;
  label: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  // The list is rendered under /[lang]/[organizationSlug]/[workspaceSlug]/workspaces;
  // swap the last segment for the workspace members page of the same scope.
  const membersHref = pathname
    ? `${pathname.slice(0, pathname.lastIndexOf("/"))}/workspace-members?workspace=${encodeURIComponent(workspaceId)}`
    : null;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            disabled={membersHref === null}
            onClick={() => {
              if (membersHref) router.push(membersHref);
            }}
          >
            <UsersIcon />
          </Button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

type WorkspaceListProps = React.ComponentProps<"div">;

function WorkspaceList({ className, ...props }: WorkspaceListProps) {
  const { shared } = useDictionary();
  const dictionary = shared.workspace;
  const list = dictionary.list;
  const { workspaces } = useWorkspaces();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // The organizations list links here with ?organization=<id> to pre-filter
  // the table to a single organization.
  const [organizationFilter, setOrganizationFilter] =
    React.useState<OrganizationFilterValue>(
      () => searchParams.get("organization") ?? ORGANIZATION_FILTER_ALL,
    );

  function handleOrganizationFilterChange(value: string | null) {
    const next = value ?? ORGANIZATION_FILTER_ALL;

    setOrganizationFilter(next);

    const params = new URLSearchParams(searchParams.toString());

    if (next === ORGANIZATION_FILTER_ALL) {
      params.delete("organization");
    } else {
      params.set("organization", next);
    }

    const query = params.toString();

    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  const organizationOptions = React.useMemo<OrganizationFilterOption[]>(() => {
    if (workspaces === null) return [];

    const options = new Map<string, OrganizationFilterOption>();

    for (const item of workspaces) {
      if (!options.has(item.organization.id)) {
        options.set(item.organization.id, {
          value: item.organization.id,
          label: item.organization.name,
        });
      }
    }

    return [getAllOption(list.organizationFilter.all), ...options.values()];
  }, [workspaces, list.organizationFilter.all]);

  const organizationFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(organizationOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [organizationOptions],
  );

  const visibleWorkspaces = React.useMemo(() => {
    if (workspaces === null) return EMPTY_WORKSPACES;

    if (organizationFilter === ORGANIZATION_FILTER_ALL) return workspaces;

    return workspaces.filter(
      (item) => item.organization.id === organizationFilter,
    );
  }, [workspaces, organizationFilter]);

  const columns = React.useMemo(
    () =>
      helper.columns([
        helper.accessor("workspace", {
          id: "name",
          header: list.columns.name,
          cell: ({ row }) => <WorkspaceNameCell item={row.original} />,
        }),
        helper.accessor((item) => item.organization.name, {
          id: "organization",
          header: list.columns.organization,
          cell: ({ row }) => (
            <span className="truncate text-muted-foreground">
              {row.original.organization.name}
            </span>
          ),
        }),
        helper.accessor("workspace", {
          id: "slug",
          header: list.columns.slug,
          cell: ({ row }) => <WorkspaceSlugCell item={row.original} />,
        }),
        helper.accessor("workspace", {
          id: "createdAt",
          header: list.columns.createdAt,
          cell: ({ row }) => (
            <WorkspaceCreatedAtCell
              createdAt={row.original.workspace.createdAt}
            />
          ),
        }),
        helper.display({
          id: "actions",
          header: list.columns.actions,
          cell: ({ row }) => (
            <div className="flex justify-center gap-1">
              <ViewWorkspaceMembersAction
                workspaceId={row.original.workspace.id}
                label={list.viewMembers}
              />
              <SetActiveWorkspaceAction
                workspaceId={row.original.workspace.id}
                organizationId={row.original.organization.id}
                setActiveLabel={list.setActive}
                activeLabel={list.active}
              />
              <EditWorkspaceAction
                workspaceId={row.original.workspace.id}
                editLabel={list.edit}
                dialogTitle={dictionary.title}
              />
            </div>
          ),
        }),
      ]),
    [dictionary, list],
  );

  const table = useTable({
    features,
    columns,
    data: visibleWorkspaces,
  });

  if (workspaces === null) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <Spinner className="size-6" />
      </div>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">{list.empty}</p>
      </div>
    );
  }

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}
      {...props}
    >
      <h2 className="text-lg font-semibold">{list.title}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Combobox
          items={organizationFilterItems}
          value={organizationFilter}
          onValueChange={(value) =>
            handleOrganizationFilterChange(value as string | null)
          }
        >
          <ComboboxInput
            placeholder={list.organizationFilter.label}
            aria-label={list.organizationFilter.label}
            showClear
          />
          <ComboboxContent>
            <ComboboxList>
              {organizationOptions.map((option) => (
                <ComboboxItem key={option.value} value={option.value}>
                  {option.label}
                </ComboboxItem>
              ))}
            </ComboboxList>
            <ComboboxEmpty>{list.organizationFilter.notFound}</ComboboxEmpty>
          </ComboboxContent>
        </Combobox>
      </div>
      {visibleWorkspaces.length === 0 ? (
        <div className="flex justify-center py-8">
          <p className="text-sm text-muted-foreground">
            {list.organizationFilter.notFound}
          </p>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
          <Table>
            <TableHeader className="sticky top-0 z-(--table-header-z-index)">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="divide-x">
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className={
                        header.column.id === "actions"
                          ? "w-32 bg-table-header text-center"
                          : "bg-table-header text-start"
                      }
                    >
                      {header.isPlaceholder ? null : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="divide-x">
                  {row.getAllCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={
                        cell.column.id === "actions" ? "text-center" : undefined
                      }
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

export { WorkspaceList };
export type { WorkspaceListProps };
