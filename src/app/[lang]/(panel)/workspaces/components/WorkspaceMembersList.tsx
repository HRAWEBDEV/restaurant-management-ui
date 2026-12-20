"use client";

import * as React from "react";
import {
  EllipsisVerticalIcon,
  Loader2Icon,
  TrashIcon,
  UserPenIcon,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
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

import {
  WORKSPACES_PATH,
  WORKSPACE_MEMBER_ROLES,
  getWorkspaceMembers,
  getWorkspaceMembersErrorStatus,
  removeWorkspaceMember,
  updateWorkspaceMemberRole,
} from "../services/workspace-service";
import type { WorkspaceMemberWithRelations } from "../services/workspace-service";

type WorkspaceMembersListProps = React.ComponentProps<"div">;
type WorkspaceMemberRole = (typeof WORKSPACE_MEMBER_ROLES)[number];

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

function MemberMenu({
  memberId,
  role,
  isOwn,
}: {
  memberId: string;
  role: WorkspaceMemberRole;
  isOwn: boolean;
}) {
  const { shared } = useDictionary();
  const members = shared.workspace.members;
  const roles = shared.workspace.roles;
  const removeConfirm = members.removeConfirm;
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const queryClient = useQueryClient();
  const { activeWorkspace } = useActiveWorkspace();
  const { canWorkspace } = usePermissions();
  const workspaceId = activeWorkspace?.id ?? null;
  const [removeOpen, setRemoveOpen] = React.useState(false);

  const canChangeRole = canWorkspace("workspace:member:update");
  const canRemoveMember = !isOwn && canWorkspace("workspace:member:remove");

  const invalidateMembers = () => {
    queryClient.invalidateQueries({
      queryKey: [WORKSPACES_PATH, workspaceId, "members"],
    });
  };

  const changeRoleMutation = useMutation({
    mutationFn: (role: WorkspaceMemberRole) =>
      updateWorkspaceMemberRole(workspaceId!, memberId, { role }),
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
    mutationFn: () => removeWorkspaceMember(workspaceId!, memberId),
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

  if (!canChangeRole && !canRemoveMember) {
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
                  changeRoleMutation.mutate(value as WorkspaceMemberRole)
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
        ) : null}
        {canChangeRole && canRemoveMember ? <DropdownMenuSeparator /> : null}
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

function WorkspaceMembersList({
  className,
  ...props
}: WorkspaceMembersListProps) {
  const { shared } = useDictionary();
  const dictionary = shared.workspace;
  const members = dictionary.members;
  const dateFns = useDateFns();
  const { tag: localeTag } = useLocale();
  const { user: currentUser } = useUser();
  const { activeWorkspace } = useActiveWorkspace();
  const workspaceId = activeWorkspace?.id ?? null;
  const [searchQuery, setSearchQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<
    WorkspaceMemberRole | "all"
  >("all");
  const roleFilterValues = ["all", ...WORKSPACE_MEMBER_ROLES] as const;
  const getRoleFilterLabel = (value: WorkspaceMemberRole | "all") =>
    value === "all" ? members.roleFilter.all : dictionary.roles[value];
  const roleFilterItems = ComboboxPrimitive.createItems(roleFilterValues, {
    getValue: (value) => value,
    getLabel: getRoleFilterLabel,
  });

  const { data, isLoading, isError, error } = useQuery({
    queryKey: [WORKSPACES_PATH, workspaceId, "members"],
    queryFn: () => getWorkspaceMembers(workspaceId!),
    enabled: workspaceId !== null,
  });

  if (!workspaceId) {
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
    const status = getWorkspaceMembersErrorStatus(error);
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
    if (roleFilter !== "all" && entry.member.role !== roleFilter) {
      return false;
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
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{members.title}</h2>
        <Badge variant="secondary" className="tabular-nums">
          {new Intl.NumberFormat(localeTag).format(entries.length)}
        </Badge>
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
            setRoleFilter((value ?? "all") as WorkspaceMemberRole | "all")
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
          {visibleEntries.map((entry: WorkspaceMemberWithRelations) => {
            const isOwn = entry.user.id === currentUser?.id;

            return (
              <div
                key={entry.member.id}
                role="listitem"
                data-own={isOwn || undefined}
                className={cn(
                  "flex flex-col gap-3 rounded-lg border bg-card p-4",
                  isOwn && "border-primary/60 bg-primary/5",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <Avatar className="size-12">
                    {entry.user.image ? (
                      <AvatarImage
                        src={getStaticAssetUrl(entry.user.image)}
                        alt={entry.user.firstName}
                      />
                    ) : null}
                    <AvatarFallback>
                      {getUserInitials(entry.user)}
                    </AvatarFallback>
                  </Avatar>
                  <MemberMenu
                    memberId={entry.member.id}
                    role={entry.member.role}
                    isOwn={isOwn}
                  />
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
                  <Badge variant="outline">
                    {dictionary.roles[entry.member.role]}
                  </Badge>
                  <span className="whitespace-nowrap text-xs text-muted-foreground">
                    {dateFns.format(
                      dateFns.parseISO(entry.member.joinedAt),
                      "d MMMM yyyy",
                      { locale: dateFns.locale },
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { WorkspaceMembersList };
export type { WorkspaceMembersListProps };
