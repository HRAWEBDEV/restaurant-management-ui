"use client";

import * as React from "react";
import {
  EllipsisVerticalIcon,
  Loader2Icon,
  TrashIcon,
  UserPenIcon,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { toast } from "sonner";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { useUser } from "@/app/[lang]/(panel)/services/user-context";
import { useDirection } from "@/components/ui/direction";
import { useDateFns } from "@/hooks/use-date-fns";
import { useLocale } from "@/internalization/locale-context";
import { useDictionary } from "@/services/dictionary-context";
import { getStaticAssetUrl } from "@/lib/static-url";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { LinearLoading } from "@/components/linear-loading";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import { IoIosSearch } from "react-icons/io";

import { useOrganizations } from "../services/organization-context";
import {
  ORGANIZATION_MEMBER_ROLES,
  ORGANIZATIONS_PATH,
  getOrganizationMembers,
  getOrganizationMembersErrorStatus,
  removeOrganizationMember,
  updateOrganizationMemberRole,
} from "../services/organization-service";
import type {
  GetOrganizationMembersResponse,
  OrganizationMemberWithRelations,
  PanelOrganization,
} from "../services/organization-service";

type MemberTableRow = {
  entry: OrganizationMemberWithRelations;
  organization: PanelOrganization;
};

type OrganizationFilterOption = {
  value: string;
  label: string;
};

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, MemberTableRow>();
const EMPTY_ROWS: MemberTableRow[] = [];
const LOADING_ROW_COUNT = 5;

function isFullMember(
  entry: GetOrganizationMembersResponse["members"][number],
): entry is OrganizationMemberWithRelations {
  return "member" in entry;
}

function getUserInitials(user: {
  firstName: string;
  lastName: string;
}): string {
  const initials = `${user.firstName.trim().charAt(0)}${user.lastName
    .trim()
    .charAt(0)}`;

  return initials || "؟";
}

function getActionMessage(
  status: number | null,
  errors: Record<"invalid" | "forbidden" | "notFound" | "generic", string>,
): string {
  if (status === 400) return errors.invalid;
  if (status === 403) return errors.forbidden;
  if (status === 404) return errors.notFound;

  return errors.generic;
}

/**
 * The engine only lets the organization owner change roles or remove
 * members, so the table gates both actions on the viewer's own membership
 * role in the row's organization instead of the permissions context —
 * which is resolved against the *active* organization and would be wrong
 * for the other organizations' rows.
 */
function MemberMenu({
  organizationId,
  memberId,
  role,
}: {
  organizationId: string;
  memberId: string;
  role: (typeof ORGANIZATION_MEMBER_ROLES)[number];
}) {
  const { shared } = useDictionary();
  const members = shared.organization.members;
  const roles = shared.organization.roles;
  const removeConfirm = members.removeConfirm;
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const queryClient = useQueryClient();
  const [removeOpen, setRemoveOpen] = React.useState(false);

  const invalidateMembers = () => {
    queryClient.invalidateQueries({
      queryKey: [ORGANIZATIONS_PATH, organizationId, "members"],
    });
  };

  const changeRoleMutation = useMutation({
    mutationFn: (role: (typeof ORGANIZATION_MEMBER_ROLES)[number]) =>
      updateOrganizationMemberRole(organizationId, memberId, { role }),
    onSuccess: () => {
      invalidateMembers();
      toast.success(members.roleChangeSuccess);
    },
    onError: (error) => {
      toast.error(
        getActionMessage(
          getOrganizationMembersErrorStatus(error),
          members.errors,
        ),
      );
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => removeOrganizationMember(organizationId, memberId),
    onSuccess: () => {
      invalidateMembers();
      toast.success(members.removeSuccess);
    },
    onError: (error) => {
      toast.error(
        getActionMessage(
          getOrganizationMembersErrorStatus(error),
          members.errors,
        ),
      );
    },
  });

  const isPending = changeRoleMutation.isPending || removeMutation.isPending;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={members.menu.label}
            disabled={isPending}
          />
        }
      >
        <EllipsisVerticalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={menuAlign} className="w-40">
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <UserPenIcon />
            {members.menu.changeRole}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={role}
              onValueChange={(value) =>
                changeRoleMutation.mutate(
                  value as (typeof ORGANIZATION_MEMBER_ROLES)[number],
                )
              }
            >
              {ORGANIZATION_MEMBER_ROLES.map((memberRole) => (
                <DropdownMenuRadioItem key={memberRole} value={memberRole}>
                  {roles[memberRole]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setRemoveOpen(true)}
        >
          <TrashIcon />
          {members.menu.delete}
        </DropdownMenuItem>
      </DropdownMenuContent>
      <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <TrashIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>{removeConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {removeConfirm.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeMutation.isPending}>
              {removeConfirm.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removeMutation.isPending}
              onClick={() =>
                removeMutation.mutate(undefined, {
                  onSuccess: () => setRemoveOpen(false),
                })
              }
            >
              {removeMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <TrashIcon />
              )}
              {removeConfirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DropdownMenu>
  );
}

function MemberUserCell({ row }: { row: MemberTableRow }) {
  const { user } = row.entry;

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar className="size-9 shrink-0">
        {user.image ? (
          <AvatarImage
            src={getStaticAssetUrl(user.image)}
            alt={user.firstName}
          />
        ) : null}
        <AvatarFallback>{getUserInitials(user)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-medium">
          {user.firstName} {user.lastName}
        </span>
        <span className="truncate text-xs text-muted-foreground" dir="ltr">
          {user.email}
        </span>
      </div>
    </div>
  );
}

function MemberOrganizationCell({ row }: { row: MemberTableRow }) {
  return (
    <span className="truncate text-muted-foreground">
      {row.organization.name}
    </span>
  );
}

function MemberRoleCell({
  role,
}: {
  role: MemberTableRow["entry"]["member"]["role"];
}) {
  const { shared } = useDictionary();

  return <Badge variant="outline">{shared.organization.roles[role]}</Badge>;
}

type OrganizationMembersTableProps = React.ComponentProps<"div">;

function OrganizationMembersTable({
  className,
  ...props
}: OrganizationMembersTableProps) {
  const { shared } = useDictionary();
  const dictionary = shared.organization;
  const members = dictionary.members;
  const membersColumns = members.columns;
  const dateFns = useDateFns();
  const { tag: localeTag } = useLocale();
  const { user: currentUser } = useUser();
  const { activeOrganization } = useActiveWorkspace();
  const { organizations } = useOrganizations();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // The organizations list links here with ?organization=<id> to pre-select
  // the filter; otherwise it defaults to the active organization. The
  // filter is required — the table always shows one organization's members.
  // `selectedOrganizationId` is the user's explicit choice; when it is
  // unset the filter derives from the URL param (while it points at an
  // organization the user still belongs to) or the active organization.
  const urlOrganizationId = searchParams.get("organization");
  const [selectedOrganizationId, setSelectedOrganizationId] = React.useState<
    string | null
  >(null);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<
    (typeof ORGANIZATION_MEMBER_ROLES)[number] | "all"
  >("all");

  const roleFilterValues = ["all", ...ORGANIZATION_MEMBER_ROLES] as const;
  const getRoleFilterLabel =
    (value: (typeof ORGANIZATION_MEMBER_ROLES)[number] | "all") =>
      value === "all" ? members.roleFilter.all : dictionary.roles[value];
  const roleFilterItems = ComboboxPrimitive.createItems(roleFilterValues, {
    getValue: (value) => value,
    getLabel: getRoleFilterLabel,
  });

  const organizationIds = React.useMemo(
    () => (organizations ?? []).map((organization) => organization.id),
    [organizations],
  );

  // The URL param wins only while it points at an organization the user
  // still belongs to; anything else falls back to the active organization.
  const organizationFilter =
    selectedOrganizationId ??
    (urlOrganizationId !== null && organizationIds.includes(urlOrganizationId)
      ? urlOrganizationId
      : (activeOrganization?.id ?? null));

  const organizationOptions = React.useMemo<OrganizationFilterOption[]>(() => {
    if (organizations === null) return [];

    const options = new Map<string, OrganizationFilterOption>();

    for (const organization of organizations) {
      if (!options.has(organization.id)) {
        options.set(organization.id, {
          value: organization.id,
          label: organization.name,
        });
      }
    }

    return [...options.values()];
  }, [organizations]);

  const organizationFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(organizationOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [organizationOptions],
  );

  function handleOrganizationFilterChange(value: string | null) {
    const next = value ?? activeOrganization?.id;

    if (!next) return;

    setSelectedOrganizationId(next);

    const params = new URLSearchParams(searchParams.toString());

    params.set("organization", next);

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  // Fetching is driven by the selected organization: the query is keyed on
  // it, so changing the filter requests that organization's members.
  const { data, isLoading, isError, error } = useQuery({
    queryKey: [ORGANIZATIONS_PATH, organizationFilter, "members"],
    queryFn: () => getOrganizationMembers(organizationFilter!),
    enabled: organizationFilter !== null,
  });

  const rows = React.useMemo<MemberTableRow[]>(() => {
    if (!data) return EMPTY_ROWS;

    const result: MemberTableRow[] = [];

    for (const entry of data.members) {
      // Every caller is a member of the organization, so the engine always
      // answers with the full shape; limited rows are skipped.
      if (!isFullMember(entry)) continue;

      result.push({ entry, organization: entry.organization });
    }

    return result;
  }, [data]);

  const viewerRole =
    rows.find((row) => row.entry.user.id === currentUser?.id)?.entry.member
      .role ?? null;

  const isLoadingView =
    organizations === null ||
    (organizationFilter === null &&
      organizations !== null &&
      organizations.length > 0) ||
    isLoading;

  const firstErrorStatus = isError
    ? getOrganizationMembersErrorStatus(error)
    : null;

  const search = searchQuery.trim().toLowerCase();
  const visibleRows = React.useMemo(() => {
    if (isLoadingView || isError) return EMPTY_ROWS;

    return rows.filter((row) => {
      if (roleFilter !== "all" && row.entry.member.role !== roleFilter) {
        return false;
      }

      if (!search) {
        return true;
      }

      const fullName =
        `${row.entry.user.firstName} ${row.entry.user.lastName}`.toLowerCase();

      return (
        fullName.includes(search) ||
        row.entry.user.email.toLowerCase().includes(search)
      );
    });
  }, [rows, roleFilter, search, isLoadingView, isError]);

  const tableColumns = React.useMemo(
    () =>
      helper.columns([
        helper.accessor(
          (row) => `${row.entry.user.firstName} ${row.entry.user.lastName}`,
          {
            id: "user",
            header: membersColumns.user,
            cell: ({ row }) => <MemberUserCell row={row.original} />,
          },
        ),
        helper.accessor((row) => row.organization.name, {
          id: "organization",
          header: membersColumns.organization,
          cell: ({ row }) => <MemberOrganizationCell row={row.original} />,
        }),
        helper.accessor((row) => row.entry.member.role, {
          id: "role",
          header: membersColumns.role,
          cell: ({ row }) => (
            <MemberRoleCell role={row.original.entry.member.role} />
          ),
        }),
        helper.accessor((row) => row.entry.member.joinedAt, {
          id: "joinedAt",
          header: membersColumns.joinedAt,
          cell: ({ row }) => (
            <span className="whitespace-nowrap text-muted-foreground tabular-nums">
              {dateFns.format(
                dateFns.parseISO(row.original.entry.member.joinedAt),
                "d MMMM yyyy",
                { locale: dateFns.locale },
              )}
            </span>
          ),
        }),
        helper.display({
          id: "actions",
          header: membersColumns.actions,
          cell: ({ row }) => {
            const isOwn = row.original.entry.user.id === currentUser?.id;

            // Only the organization owner can act on other members; owners
            // cannot act on their own membership.
            if (viewerRole !== "owner" || isOwn) return null;

            return (
              <MemberMenu
                organizationId={row.original.organization.id}
                memberId={row.original.entry.member.id}
                role={row.original.entry.member.role}
              />
            );
          },
        }),
      ]),
    [membersColumns, dateFns, currentUser, viewerRole],
  );

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleRows,
  });

  if (organizations !== null && organizations.length === 0) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">
          {dictionary.list.empty}
        </p>
      </div>
    );
  }

  if (isError && !isLoadingView) {
    const message =
      firstErrorStatus === 404
        ? members.errors.notFound
        : firstErrorStatus === 401
          ? members.errors.forbidden
          : members.errors.generic;

    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
    );
  }

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}
      {...props}
    >
      {isLoadingView ? <LinearLoading label={members.loading} /> : null}
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{members.title}</h2>
        {isLoadingView ? null : (
          <Badge variant="secondary" className="tabular-nums">
            {new Intl.NumberFormat(localeTag).format(rows.length)}
          </Badge>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <InputGroup>
          <InputGroupInput
            type="search"
            disabled={isLoadingView}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={members.search.placeholder}
            aria-label={members.search.placeholder}
          />
          <InputGroupAddon align="inline-start">
            <IoIosSearch className="size-5" />
          </InputGroupAddon>
        </InputGroup>
        <Combobox
          items={organizationFilterItems}
          value={organizationFilter}
          onValueChange={(value) =>
            handleOrganizationFilterChange(value as string | null)
          }
        >
          <ComboboxInput
            className="w-full"
            disabled={isLoadingView}
            placeholder={members.organizationFilter.label}
            aria-label={members.organizationFilter.label}
          />
          <ComboboxContent>
            <ComboboxList>
              {organizationOptions.map((option) => (
                <ComboboxItem key={option.value} value={option.value}>
                  {option.label}
                </ComboboxItem>
              ))}
            </ComboboxList>
            <ComboboxEmpty>{members.organizationFilter.notFound}</ComboboxEmpty>
          </ComboboxContent>
        </Combobox>
        <Combobox
          items={roleFilterItems}
          value={roleFilter}
          onValueChange={(value) =>
            setRoleFilter(
              (value ?? "all") as
                | (typeof ORGANIZATION_MEMBER_ROLES)[number]
                | "all",
            )
          }
        >
          <ComboboxInput
            className="w-full"
            disabled={isLoadingView}
            placeholder={members.roleFilter.label}
            aria-label={members.roleFilter.label}
            showClear
          />
          <ComboboxContent>
            <ComboboxList>
              {roleFilterValues.map((value) => (
                <ComboboxItem key={value} value={value}>
                  {getRoleFilterLabel(value)}
                </ComboboxItem>
              ))}
            </ComboboxList>
            <ComboboxEmpty>{members.search.notFound}</ComboboxEmpty>
          </ComboboxContent>
        </Combobox>
      </div>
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
                        ? "w-24 bg-table-header text-center"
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
            {isLoadingView ? (
              Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
                <TableRow key={`loading-${index}`} className="divide-x">
                  <TableCell colSpan={tableColumns.length}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={tableColumns.length}
                  className="h-24 text-center"
                >
                  <span className="text-sm text-muted-foreground">
                    {members.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : visibleRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={tableColumns.length}
                  className="h-24 text-center"
                >
                  <span className="text-sm text-muted-foreground">
                    {members.search.notFound}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="divide-x">
                  {row.getAllCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={
                        cell.column.id === "actions"
                          ? "text-center"
                          : undefined
                      }
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export { OrganizationMembersTable };
export type { OrganizationMembersTableProps };
