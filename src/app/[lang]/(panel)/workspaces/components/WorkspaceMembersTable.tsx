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
  rowSelectionFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { RowSelectionState } from "@tanstack/react-table";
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

import { useWorkspaces } from "../services/workspace-context";
import {
  WORKSPACE_MEMBER_ROLES,
  WORKSPACES_PATH,
  getWorkspaceMembers,
  getWorkspaceMembersErrorStatus,
  removeWorkspaceMember,
  updateWorkspaceMemberRole,
} from "../services/workspace-service";
import type {
  GetWorkspacesResponse,
  WorkspaceMemberWithRelations,
} from "../services/workspace-service";

type WorkspaceMemberTableRow = {
  entry: WorkspaceMemberWithRelations;
  organization: GetWorkspacesResponse["workspaces"][number]["organization"];
};

type WorkspaceFilterOption = {
  value: string;
  label: string;
};

const features = tableFeatures({ rowSelectionFeature });
const helper = createColumnHelper<typeof features, WorkspaceMemberTableRow>();
const EMPTY_ROWS: WorkspaceMemberTableRow[] = [];
const LOADING_ROW_COUNT = 5;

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
 * workspace:member:update / workspace:member:remove are granted to
 * workspace admins, with organization owners holding the workspace admin
 * role implicitly. The viewer's explicit workspace membership row comes
 * with the fetched members, and their organization role for the
 * workspace's organization comes from the workspaces list — so the menu
 * is gated on the viewer's role in the selected workspace's scope instead
 * of the permissions context, which only knows the *active* workspace.
 */
function MemberMenu({
  workspaceId,
  memberId,
  role,
}: {
  workspaceId: string;
  memberId: string;
  role: (typeof WORKSPACE_MEMBER_ROLES)[number];
}) {
  const { shared } = useDictionary();
  const members = shared.workspace.members;
  const roles = shared.workspace.roles;
  const removeConfirm = members.removeConfirm;
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const queryClient = useQueryClient();
  const [removeOpen, setRemoveOpen] = React.useState(false);

  const invalidateMembers = () => {
    queryClient.invalidateQueries({
      queryKey: [WORKSPACES_PATH, workspaceId, "members"],
    });
  };

  const changeRoleMutation = useMutation({
    mutationFn: (role: (typeof WORKSPACE_MEMBER_ROLES)[number]) =>
      updateWorkspaceMemberRole(workspaceId, memberId, { role }),
    onSuccess: () => {
      invalidateMembers();
      toast.success(members.roleChangeSuccess);
    },
    onError: (error) => {
      toast.error(
        getActionMessage(getWorkspaceMembersErrorStatus(error), members.errors),
      );
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => removeWorkspaceMember(workspaceId, memberId),
    onSuccess: () => {
      invalidateMembers();
      toast.success(members.removeSuccess);
    },
    onError: (error) => {
      toast.error(
        getActionMessage(getWorkspaceMembersErrorStatus(error), members.errors),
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
                  value as (typeof WORKSPACE_MEMBER_ROLES)[number],
                )
              }
            >
              {WORKSPACE_MEMBER_ROLES.map((memberRole) => (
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

function MemberUserCell({ row }: { row: WorkspaceMemberTableRow }) {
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

function MemberOrganizationCell({ row }: { row: WorkspaceMemberTableRow }) {
  return (
    <span className="truncate text-muted-foreground">
      {row.organization.name}
    </span>
  );
}

function MemberRoleCell({
  role,
}: {
  role: WorkspaceMemberTableRow["entry"]["member"]["role"];
}) {
  const { shared } = useDictionary();

  return <Badge variant="outline">{shared.workspace.roles[role]}</Badge>;
}

type WorkspaceMembersTableProps = React.ComponentProps<"div">;

function WorkspaceMembersTable({
  className,
  ...props
}: WorkspaceMembersTableProps) {
  const { shared } = useDictionary();
  const dictionary = shared.workspace;
  const members = dictionary.members;
  const membersColumns = members.columns;
  const dateFns = useDateFns();
  const { tag: localeTag } = useLocale();
  const { user: currentUser } = useUser();
  const { activeWorkspace } = useActiveWorkspace();
  const { workspaces } = useWorkspaces();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // The workspaces list links here with ?workspace=<id> to pre-select the
  // filter; otherwise it defaults to the active workspace. The filter is
  // required — the table always shows one workspace's members.
  // `selectedWorkspaceId` is the user's explicit choice; when it is unset
  // the filter derives from the URL param (while it points at a workspace
  // the user still belongs to) or the active workspace.
  const urlWorkspaceId = searchParams.get("workspace");
  const [selectedWorkspaceId, setSelectedWorkspaceId] = React.useState<
    string | null
  >(null);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<
    (typeof WORKSPACE_MEMBER_ROLES)[number] | "all"
  >("all");
  // TanStack row selection, keyed by the stable row (membership) id so
  // selections survive refetches and workspace-filter switches.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const roleFilterValues = ["all", ...WORKSPACE_MEMBER_ROLES] as const;
  const getRoleFilterLabel = (
    value: (typeof WORKSPACE_MEMBER_ROLES)[number] | "all",
  ) => (value === "all" ? members.roleFilter.all : dictionary.roles[value]);
  const roleFilterItems = ComboboxPrimitive.createItems(roleFilterValues, {
    getValue: (value) => value,
    getLabel: getRoleFilterLabel,
  });

  const workspaceIds = React.useMemo(
    () => (workspaces ?? []).map((item) => item.workspace.id),
    [workspaces],
  );

  // The URL param wins only while it points at a workspace the user still
  // belongs to; anything else falls back to the active workspace.
  const workspaceFilter =
    selectedWorkspaceId ??
    (urlWorkspaceId !== null && workspaceIds.includes(urlWorkspaceId)
      ? urlWorkspaceId
      : (activeWorkspace?.id ?? null));

  const workspaceOptions = React.useMemo<WorkspaceFilterOption[]>(() => {
    if (workspaces === null) return [];

    // Disambiguate same-named workspaces of different organizations.
    const nameCounts = new Map<string, number>();

    for (const item of workspaces) {
      nameCounts.set(
        item.workspace.name,
        (nameCounts.get(item.workspace.name) ?? 0) + 1,
      );
    }

    const options = new Map<string, WorkspaceFilterOption>();

    for (const item of workspaces) {
      if (options.has(item.workspace.id)) continue;

      const isAmbiguous = (nameCounts.get(item.workspace.name) ?? 0) > 1;

      options.set(item.workspace.id, {
        value: item.workspace.id,
        label: isAmbiguous
          ? `${item.workspace.name} — ${item.organization.name}`
          : item.workspace.name,
      });
    }

    return [...options.values()];
  }, [workspaces]);

  const workspaceFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(workspaceOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [workspaceOptions],
  );

  function handleWorkspaceFilterChange(value: string | null) {
    const next = value ?? activeWorkspace?.id;

    if (!next) return;

    setSelectedWorkspaceId(next);

    const params = new URLSearchParams(searchParams.toString());

    params.set("workspace", next);

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  // Fetching is driven by the selected workspace: the query is keyed on
  // it, so changing the filter requests that workspace's members.
  const { data, isLoading, isError, error } = useQuery({
    queryKey: [WORKSPACES_PATH, workspaceFilter, "members"],
    queryFn: () => getWorkspaceMembers(workspaceFilter!),
    enabled: workspaceFilter !== null,
  });

  const rows = React.useMemo<WorkspaceMemberTableRow[]>(() => {
    if (!data) return EMPTY_ROWS;

    const result: WorkspaceMemberTableRow[] = [];

    for (const entry of data.members) {
      result.push({ entry, organization: entry.organization });
    }

    return result;
  }, [data]);

  const viewerWorkspaceRole =
    rows.find((row) => row.entry.user.id === currentUser?.id)?.entry.member
      .role ?? null;

  // Organization owners hold the workspace admin role implicitly, even
  // without an explicit workspace membership row.
  const viewerOrganizationRole =
    (workspaces ?? []).find((item) => item.workspace.id === workspaceFilter)
      ?.member.role ?? null;

  const canManage =
    viewerWorkspaceRole === "admin" || viewerOrganizationRole === "owner";

  const isLoadingView =
    workspaces === null ||
    (workspaceFilter === null &&
      workspaces !== null &&
      workspaces.length > 0) ||
    isLoading;

  const firstErrorStatus = isError
    ? getWorkspaceMembersErrorStatus(error)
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

            // Workspace admins and organization owners cannot act on their
            // own membership.
            if (!canManage || isOwn) return null;

            return (
              <MemberMenu
                workspaceId={row.original.entry.workspace.id}
                memberId={row.original.entry.member.id}
                role={row.original.entry.member.role}
              />
            );
          },
        }),
      ]),
    [membersColumns, dateFns, currentUser, canManage],
  );

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleRows,
    // Stable identity, not the default index, so React keys rows by the
    // membership id and any row-model churn keeps row components stable.
    getRowId: (row) => row.entry.member.id,
    // Click-to-select rows, owned as controlled state so selections survive
    // refetches (rows keyed by the stable `getRowId`).
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
  });

  if (workspaces !== null && workspaces.length === 0) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">{dictionary.list.empty}</p>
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
          items={workspaceFilterItems}
          value={workspaceFilter}
          onValueChange={(value) =>
            handleWorkspaceFilterChange(value as string | null)
          }
        >
          <ComboboxInput
            className="w-full"
            disabled={isLoadingView}
            placeholder={members.workspaceFilter.label}
            aria-label={members.workspaceFilter.label}
          />
          <ComboboxContent>
            <ComboboxList>
              {workspaceOptions.map((option) => (
                <ComboboxItem key={option.value} value={option.value}>
                  {option.label}
                </ComboboxItem>
              ))}
            </ComboboxList>
            <ComboboxEmpty>{members.workspaceFilter.notFound}</ComboboxEmpty>
          </ComboboxContent>
        </Combobox>
        <Combobox
          items={roleFilterItems}
          value={roleFilter}
          onValueChange={(value) =>
            setRoleFilter(
              (value ?? "all") as
                (typeof WORKSPACE_MEMBER_ROLES)[number] | "all",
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
        {isLoadingView ? <LinearLoading label={members.loading} /> : null}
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
              table.getRowModel().rows.map((row) => {
                const isSelected = row.getIsSelected();

                return (
                  <TableRow
                    key={row.id}
                    className={cn(
                      "divide-x",
                      // Overrides the primitive's neutral
                      // `data-[state=selected]:bg-muted` with the themed
                      // selection tint (same `data-state` variant, so `cn`'s
                      // tailwind-merge keeps the later one).
                      isSelected && "data-[state=selected]:bg-table-row-selected",
                    )}
                    data-state={isSelected ? "selected" : undefined}
                    aria-selected={isSelected}
                    onClick={(event) => row.getToggleSelectedHandler()(event)}
                  >
                    {row.getAllCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={
                          cell.column.id === "actions" ? "text-center" : undefined
                        }
                        onClick={
                          cell.column.id === "actions"
                            ? (event) => event.stopPropagation()
                            : undefined
                        }
                      >
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export { WorkspaceMembersTable };
export type { WorkspaceMembersTableProps };
