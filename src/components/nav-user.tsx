"use client";

import * as React from "react";

import { ConfirmLogoutAlert } from "@/app/[lang]/(panel)/components/ConfirmLogoutAlert";
import { useSettings } from "@/app/[lang]/(panel)/settings/services/settings-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { ChevronsUpDownIcon, LogOutIcon, UserIcon } from "lucide-react";
import { getStaticAssetUrl } from "@/lib/static-url";

export type NavUserLabels = {
  account: string;
  notifications: string;
  logout: string;
};

export type NavUserUser = {
  name?: string;
  email?: string;
  avatar?: string;
};

export type NavUserProps = {
  user: NavUserUser;
  labels: NavUserLabels;
};

function getInitials(name?: string) {
  return name?.trim().slice(0, 2) || "؟";
}

export function NavUser({ user, labels }: NavUserProps) {
  const { isMobile } = useSidebar();
  const { open } = useSettings();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const initials = getInitials(user.name);

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />
            }
          >
            <Avatar className="size-10 group-data-[collapsible=icon]:size-8">
              {user.avatar ? (
                <AvatarImage
                  src={getStaticAssetUrl(user.avatar)}
                  alt={user.name}
                />
              ) : null}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-start text-sm leading-tight">
              {user.name ? (
                <span className="truncate font-medium">{user.name}</span>
              ) : null}
              {user.email ? (
                <span className="truncate text-xs">{user.email}</span>
              ) : null}
            </div>
            <ChevronsUpDownIcon className="ms-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-fit"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-start text-sm">
                  <Avatar className="size-10">
                    {user.avatar ? (
                      <AvatarImage
                        src={getStaticAssetUrl(user.avatar)}
                        alt={user.name}
                      />
                    ) : null}
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-start text-sm leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs">{user.email}</span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => open("user")}>
                <UserIcon />
                {labels.account}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setConfirmOpen(true)}
            >
              <LogOutIcon />
              {labels.logout}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <ConfirmLogoutAlert open={confirmOpen} onOpenChange={setConfirmOpen} />
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
