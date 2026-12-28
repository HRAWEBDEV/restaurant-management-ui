"use client";

import * as React from "react";
import {
  EllipsisVerticalIcon,
  Loader2Icon,
  TrashIcon,
  UserCheckIcon,
  UserPenIcon,
  UserPlusIcon,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useUser } from "@/app/[lang]/(panel)/services/user-context";
import {
  WORKSPACES_PATH,
  addWorkspaceMember,
  getAddWorkspaceMemberErrorStatus,
  getWorkspaceMembers,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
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
import { Spinner } from "@/components/ui/spinner";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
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

import { InviteUsersDialog } from "./InviteUsersDialog";
import { CreateOrganizationUserDialog } from "./CreateOrganizationUserDialog";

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
} from "../services/organization-service";

type OrganizationMembersListProps = React.ComponentProps<"div">;
type OrganizationMemberRole =
  (typeof ORGANIZATION_MEMBER_ROLES)[number];

function getUserInitials(user: {
  firstName: string;
  lastName: string;
}): string {
  const initials = `${user.firstName.trim().charAt(0)}${user.lastName
    .trim()
    .charAt(0)}`;

  return initials || "؟";
}

function isFullMember(
  entry: GetOrganizationMembersResponse["members"][number],
): entry is OrganizationMemberWithRelations {
  return "member" in entry;
}

function getActionMessage(
  status: number | null,
  errors: Record<"invalid" | "forbidden" | "notFound" | "generic", string> & {
    conflict?: string;
  },
): string {
  if (status === 400) return errors.invalid;
  if (status === 403) return errors.forbidden;
  if (status === 404) return errors.notFound;
  if (status === 409) return errors.conflict ?? errors.generic;

  return errors.generic;
}

function MemberMenu({
  memberId,
  userId,
  role,
  isWorkspaceMember,
  isOwn,
}: {
  memberId: string;
  userId: string;
  role: OrganizationMemberRole;
  isWorkspaceMember: boolean | null;
  isOwn: boolean;
}) {
  const { shared } = useDictionary();
  const members = shared.organization.members;
  const roles = shared.organization.roles;
  const removeConfirm = members.removeConfirm;
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useActiveWorkspace();
  const { canOrganization, canWorkspace } = usePermissions();
  const organizationId = activeOrganization?.id ?? null;
  const activeWorkspaceId = activeWorkspace?.id ?? null;
  const [removeOpen, setRemoveOpen] = React.useState(false);

  const canAddToWorkspace =
    activeWorkspaceId !== null &&
    isWorkspaceMember !== null &&
    canWorkspace("workspace:member:add");
  const canChangeRole = canOrganization("organization:member:update");
  const canRemoveMember = !isOwn && canOrganization("organization:member:remove");

  const invalidateMembers = () => {
    queryClient.invalidateQueries({
      queryKey: [ORGANIZATIONS_PATH, organizationId, "members"],
    });
  };

  const changeRoleMutation = useMutation({
    mutationFn: (role: OrganizationMemberRole) =>
      updateOrganizationMemberRole(organizationId!, memberId, { role }),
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
    mutationFn: () => removeOrganizationMember(organizationId!, memberId),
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

  const addWorkspaceMemberMutation = useMutation({
    mutationFn: () => addWorkspaceMember(activeWorkspaceId!, { userId }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [WORKSPACES_PATH, activeWorkspaceId, "members"],
      });
      toast.success(members.workspace.addSuccess);
    },
    onError: (error) => {
      toast.error(
        getActionMessage(
          getAddWorkspaceMemberErrorStatus(error),
          members.workspace.errors,
        ),
      );
    },
  });

  const isPending =
    changeRoleMutation.isPending ||
    removeMutation.isPending ||
    addWorkspaceMemberMutation.isPending;

  if (!canAddToWorkspace && !canChangeRole && !canRemoveMember) {
    return null;
  }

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
        {canAddToWorkspace ? (
          <DropdownMenuItem
            disabled={
              isWorkspaceMember || addWorkspaceMemberMutation.isPending
            }
            onClick={() => addWorkspaceMemberMutation.mutate()}
          >
            {addWorkspaceMemberMutation.isPending ? (
              <Loader2Icon className="animate-spin" />
            ) : isWorkspaceMember ? (
              <UserCheckIcon />
            ) : (
              <UserPlusIcon />
            )}
            {isWorkspaceMember
              ? members.workspace.isMember
              : members.workspace.addToWorkspace}
          </DropdownMenuItem>
        ) : null}
        {canChangeRole ? (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <UserPenIcon />
              {members.menu.changeRole}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={role}
                onValueChange={(value) =>
                  changeRoleMutation.mutate(value as OrganizationMemberRole)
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
        ) : null}
        {(canAddToWorkspace || canChangeRole) && canRemoveMember ? (
          <DropdownMenuSeparator />
        ) : null}
        {canRemoveMember ? (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setRemoveOpen(true)}
          >
            <TrashIcon />
            {members.menu.delete}
          </DropdownMenuItem>
        ) : null}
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

function OrganizationMembersList({
  className,
  ...props
}: OrganizationMembersListProps) {
  const { shared } = useDictionary();
  const dictionary = shared.organization;
  const members = dictionary.members;
  const dateFns = useDateFns();
  const { tag: localeTag } = useLocale();
  const { user: currentUser } = useUser();
  const { activeOrganization, activeWorkspace } = useActiveWorkspace();
  const { canOrganization } = usePermissions();
  const canInvite = canOrganization("organization:member:invite");
  const canCreateUser = canOrganization("organization:user:create");
  const organizationId = activeOrganization?.id ?? null;
  const activeWorkspaceId = activeWorkspace?.id ?? null;
  const [searchQuery, setSearchQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<
    OrganizationMemberRole | "all"
  >("all");
  // Click-to-select cards, mirroring the grid lists' row selection; keyed
  // by the rendered card key (membership id, or the index fallback for
  // limited members).
  const [selectedMemberIds, setSelectedMemberIds] = React.useState<
    ReadonlySet<string>
  >(new Set());

  function toggleMemberSelected(memberKey: string) {
    setSelectedMemberIds((previous) => {
      const next = new Set(previous);

      if (next.has(memberKey)) {
        next.delete(memberKey);
      } else {
        next.add(memberKey);
      }

      return next;
    });
  }
  const roleFilterValues = ["all", ...ORGANIZATION_MEMBER_ROLES] as const;
  const getRoleFilterLabel = (value: OrganizationMemberRole | "all") =>
    value === "all" ? members.roleFilter.all : dictionary.roles[value];
  const roleFilterItems = ComboboxPrimitive.createItems(roleFilterValues, {
    getValue: (value) => value,
    getLabel: getRoleFilterLabel,
  });

  const { data, isLoading, isError, error } = useQuery({
    queryKey: [ORGANIZATIONS_PATH, organizationId, "members"],
    queryFn: () => getOrganizationMembers(organizationId!),
    enabled: organizationId !== null,
  });

  const workspaceMembersQuery = useQuery({
    queryKey: [WORKSPACES_PATH, activeWorkspaceId, "members"],
    queryFn: () => getWorkspaceMembers(activeWorkspaceId!),
    enabled: activeWorkspaceId !== null,
  });

  const workspaceMembers = workspaceMembersQuery.data?.members;
  const workspaceMemberUserIds = new Set(
    (workspaceMembers ?? []).map((entry) => entry.user.id),
  );

  if (!organizationId) {
    return null;
  }

  if (isLoading) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <Spinner className="size-6" />
      </div>
    );
  }

  if (isError) {
    const status = getOrganizationMembersErrorStatus(error);
    const message =
      status === 404
        ? members.errors.notFound
        : status === 401
          ? members.errors.forbidden
          : members.errors.generic;

    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
    );
  }

  const entries = data?.members ?? [];
  const search = searchQuery.trim().toLowerCase();
  const visibleEntries = entries.filter((entry) => {
    if (roleFilter !== "all") {
      if (!isFullMember(entry) || entry.member.role !== roleFilter) {
        return false;
      }
    }

    if (!search) {
      return true;
    }

    const fullName =
      `${entry.user.firstName} ${entry.user.lastName}`.toLowerCase();

    return (
      fullName.includes(search) ||
      entry.user.email.toLowerCase().includes(search)
    );
  });

  if (entries.length === 0) {
    return (
      <div className={cn("flex justify-center py-8", className)} {...props}>
        <p className="text-sm text-muted-foreground">{members.empty}</p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{members.title}</h2>
          <Badge variant="secondary" className="tabular-nums">
            {new Intl.NumberFormat(localeTag).format(entries.length)}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {canInvite ? (
            <InviteUsersDialog organizationId={organizationId} />
          ) : null}
          {canCreateUser ? (
            <CreateOrganizationUserDialog
              organizationId={organizationId}
              activeWorkspaceId={activeWorkspaceId}
            />
          ) : null}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <InputGroup>
          <InputGroupInput
            type="search"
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
          items={roleFilterItems}
          value={roleFilter}
          onValueChange={(value) =>
            setRoleFilter((value ?? "all") as OrganizationMemberRole | "all")
          }
        >
          <ComboboxInput
            className="w-full"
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
      {visibleEntries.length === 0 ? (
        <div className="flex justify-center py-8">
          <p className="text-sm text-muted-foreground">
            {members.search.notFound}
          </p>
        </div>
      ) : (
        <div
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          role="list"
        >
          {visibleEntries.map((entry, index) => {
            const full = isFullMember(entry) ? entry : null;
            const key = full?.member.id ?? `limited-${index}`;
            const isOwn = currentUser
              ? full
                ? full.user.id === currentUser.id
                : entry.user.email === currentUser.email
              : false;
            const isWorkspaceMember = full
              ? workspaceMemberUserIds.has(full.member.userId)
              : null;
            const isSelected = selectedMemberIds.has(key);

            return (
              <div
                key={key}
                role="listitem"
                data-own={isOwn || undefined}
                data-state={isSelected ? "selected" : undefined}
                // `aria-selected` is not supported on the `listitem` role —
                // the state is carried by the data attributes instead.
                data-selected={isSelected || undefined}
                onClick={() => toggleMemberSelected(key)}
                className={cn(
                  "flex cursor-pointer select-none flex-col gap-3 rounded-lg border bg-card p-4",
                  isOwn && "border-primary/60 bg-primary/5",
                  // The themed selection tint wins over the own-card tint
                  // when a card is both.
                  isSelected && "border-primary/60 bg-table-row-selected",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <Avatar className="size-12">
                    {full?.user.image ? (
                      <AvatarImage
                        src={getStaticAssetUrl(full.user.image)}
                        alt={full.user.firstName}
                      />
                    ) : null}
                    <AvatarFallback>
                      {getUserInitials(entry.user)}
                    </AvatarFallback>
                  </Avatar>
                  {full ? (
                    // Opening the member menu is not a card click: it never
                    // (de)selects the card.
                    <div onClick={(event) => event.stopPropagation()}>
                      <MemberMenu
                        memberId={full.member.id}
                        userId={full.member.userId}
                        role={full.member.role}
                        isWorkspaceMember={
                          workspaceMembers ? isWorkspaceMember : null
                        }
                        isOwn={isOwn}
                      />
                    </div>
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">
                    {entry.user.firstName} {entry.user.lastName}
                  </span>
                  <span
                    className="truncate text-xs text-muted-foreground"
                    dir="ltr"
                  >
                    {entry.user.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  {full ? (
                    <Badge variant="outline">
                      {dictionary.roles[full.member.role]}
                    </Badge>
                  ) : null}
                  {full ? (
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      {dateFns.format(
                        dateFns.parseISO(full.member.joinedAt),
                        "d MMMM yyyy",
                        { locale: dateFns.locale },
                      )}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { OrganizationMembersList };
export type { OrganizationMembersListProps };
