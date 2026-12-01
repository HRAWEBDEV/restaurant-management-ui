"use client";

import * as React from "react";

import { useUser } from "@/app/[lang]/(panel)/services/user-context";

import { NavMain, NavSearch } from "@/components/nav-main";
import { NavUser, type NavUserUser } from "@/components/nav-user";
import { WorkspaceSwitcher } from "@/components/workspace-switcher";
import { useDirection } from "@/components/ui/direction";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";

export type WorkspaceSwitcherWorkspace = {
  name: string;
  description: string;
  logo: React.ReactNode;
};

export type NavMainSubItem = {
  title: string;
  url: string;
};

export type NavMainItem = {
  title: string;
  url: string;
  icon: React.ReactNode;
  isActive?: boolean;
  items?: NavMainSubItem[];
};

export type PanelSidebarLabels = {
  workspace: {
    label: string;
    add: string;
  };
  user: {
    account: string;
    notifications: string;
    logout: string;
  };
  search: {
    placeholder: string;
    bookmarks: string;
  };
};

export type PanelSidebarProps = React.ComponentProps<typeof Sidebar> & {
  labels: PanelSidebarLabels;
  workspaces: WorkspaceSwitcherWorkspace[];
  navItems: NavMainItem[];
};

export function AppSidebar({
  labels,
  workspaces,
  navItems,
  ...props
}: PanelSidebarProps) {
  const direction = useDirection();
  const side = direction === "rtl" ? "right" : "left";
  const { user } = useUser();

  const navUser: NavUserUser = {
    name: user?.name,
    email: user?.email,
    avatar: user?.image ?? undefined,
  };

  return (
    <Sidebar collapsible="icon" side={side} {...props}>
      <SidebarHeader>
        <WorkspaceSwitcher workspaces={workspaces} labels={labels.workspace} />
      </SidebarHeader>
      <SidebarContent>
        <NavSearch labels={labels.search} />
        <NavMain items={navItems} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={navUser} labels={labels.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
