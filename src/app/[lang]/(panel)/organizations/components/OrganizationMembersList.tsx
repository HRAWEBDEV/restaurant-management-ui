"use client";

import * as React from "react";
import {
  EllipsisIcon,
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
        <EllipsisIcon />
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
      <div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        role="list"
      >
        {entries.map((entry, index) => {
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

          return (
            <div
              key={key}
              role="listitem"
              data-own={isOwn || undefined}
              className={cn(
                "flex flex-col gap-3 rounded-lg border bg-card p-4",
                isOwn && "border-primary/60 bg-primary/5",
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
                  <MemberMenu
                    memberId={full.member.id}
                    userId={full.member.userId}
                    role={full.member.role}
                    isWorkspaceMember={
                      workspaceMembers ? isWorkspaceMember : null
                    }
                    isOwn={isOwn}
                  />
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
    </div>
  );
}

export { OrganizationMembersList };
export type { OrganizationMembersListProps };
