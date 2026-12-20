"use client";

import * as React from "react";
import { LayoutGridIcon, PencilIcon, UsersIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";

import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useDateFns } from "@/hooks/use-date-fns";
import { getStaticAssetUrl } from "@/lib/static-url";
import { cn } from "@/lib/utils";
import { useDictionary } from "@/services/dictionary-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useOrganizations } from "../services/organization-context";
import type { PanelOrganization } from "../services/organization-service";
import { OrganizationForm } from "./OrganizationForm";

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, PanelOrganization>();
const EMPTY_ORGANIZATIONS: PanelOrganization[] = [];

function getInitials(organization: PanelOrganization): string {
  return organization.name.trim().slice(0, 2) || "؟";
}

function OrganizationNameCell({
  organization,
  logoAlt,
}: {
  organization: PanelOrganization;
  logoAlt: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <Avatar className="size-9">
        {organization.logo ? (
          <AvatarImage
            src={getStaticAssetUrl(organization.logo)}
            alt={logoAlt}
          />
        ) : null}
        <AvatarFallback className="text-xs">
          {getInitials(organization)}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{organization.name}</span>
        {organization.description ? (
          <span className="truncate text-xs text-muted-foreground">
            {organization.description}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function OrganizationSlugCell({
  organization,
}: {
  organization: PanelOrganization;
}) {
  return (
    <span className="text-muted-foreground" dir="ltr">
      {organization.slug}
    </span>
  );
}

function OrganizationCreatedAtCell({ createdAt }: { createdAt: string }) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(createdAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function EditOrganizationAction({
  organizationId,
  editLabel,
  dialogTitle,
}: {
  organizationId: string;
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
          <OrganizationForm organizationId={organizationId} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ViewWorkspacesAction({
  organizationId,
  label,
}: {
  organizationId: string;
  label: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  // The list is rendered under /[lang]/[organizationSlug]/[workspaceSlug]/organizations;
  // swap the last segment for the workspaces page of the same scope.
  const workspacesHref = pathname
    ? `${pathname.slice(0, pathname.lastIndexOf("/"))}/workspaces?organization=${encodeURIComponent(organizationId)}`
    : null;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            disabled={workspacesHref === null}
            onClick={() => {
              if (workspacesHref) router.push(workspacesHref);
            }}
          >
            <LayoutGridIcon />
          </Button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function ViewMembersAction({
  organizationId,
  label,
}: {
  organizationId: string;
  label: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  // The list is rendered under /[lang]/[organizationSlug]/[workspaceSlug]/organizations;
  // swap the last segment for the organization members page of the same scope.
  const membersHref = pathname
    ? `${pathname.slice(0, pathname.lastIndexOf("/"))}/members?organization=${encodeURIComponent(organizationId)}`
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

type OrganizationListProps = React.ComponentProps<"div">;

function OrganizationList({ className, ...props }: OrganizationListProps) {
  const { shared } = useDictionary();
  const dictionary = shared.organization;
  const list = dictionary.list;
  const { organizations } = useOrganizations();
  const { canOrganization } = usePermissions();
  const canEdit = canOrganization("organization:update");

  const columns = React.useMemo(() => {
    return helper.columns([
      helper.accessor("name", {
        header: list.columns.name,
        cell: ({ row }) => (
          <OrganizationNameCell
            organization={row.original}
            logoAlt={dictionary.logo.alt}
          />
        ),
      }),
      helper.accessor("slug", {
        header: list.columns.slug,
        cell: ({ row }) => <OrganizationSlugCell organization={row.original} />,
      }),
      helper.accessor("createdAt", {
        header: list.columns.createdAt,
        cell: ({ row }) => (
          <OrganizationCreatedAtCell createdAt={row.original.createdAt} />
        ),
      }),
      helper.display({
        id: "actions",
        header: list.columns.actions,
        cell: ({ row }) => (
          <div className="flex justify-center gap-1">
            <ViewWorkspacesAction
              organizationId={row.original.id}
              label={list.viewWorkspaces}
            />
            <ViewMembersAction
              organizationId={row.original.id}
              label={list.viewMembers}
            />
            {canEdit ? (
              <EditOrganizationAction
                organizationId={row.original.id}
                editLabel={list.edit}
                dialogTitle={list.title}
              />
            ) : null}
          </div>
        ),
      }),
    ]);
  }, [dictionary, list, canEdit]);

  const table = useTable({
    features,
    columns,
    data: organizations ?? EMPTY_ORGANIZATIONS,
  });

  if (organizations === null) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <Spinner className="size-6" />
      </div>
    );
  }

  if (organizations.length === 0) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">{list.empty}</p>
      </div>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-4", className)} {...props}>
      <h2 className="text-lg font-semibold">{list.title}</h2>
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
                    className={cell.column.id === "actions" ? "text-center" : undefined}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export { OrganizationList };
export type { OrganizationListProps };
