"use client";

import * as React from "react";

import { useUser } from "@/app/[lang]/(panel)/services/user-context";
import { useBookmarks } from "@/app/[lang]/(panel)/services/bookmarks-context";
import {
  SidebarStatus,
  type SidebarStatusLabels,
} from "@/app/[lang]/(panel)/components/SidebarStatus";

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

export type NavMainSubItem = {
  title: string;
  url: string;
};

export type NavMainItem = {
  title: string;
  url: string;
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
    notFound: string;
  };
  status: SidebarStatusLabels;
};

export type PanelSidebarProps = React.ComponentProps<typeof Sidebar> & {
  labels: PanelSidebarLabels;
  icon: React.ReactNode;
  navItems: NavMainItem[];
};

export function AppSidebar({ labels, icon, navItems, ...props }: PanelSidebarProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [onlyBookmarks, setOnlyBookmarks] = React.useState(false);
  const { bookmarkedUrls, toggleBookmark } = useBookmarks();

  const direction = useDirection();
  const side = direction === "rtl" ? "right" : "left";
  const { user } = useUser();

  const toggleOnlyBookmarks = React.useCallback(() => {
    setOnlyBookmarks((previous) => !previous);
  }, []);

  const navUser: NavUserUser = {
    name: user?.name,
    email: user?.email,
    avatar: user?.image ?? undefined,
  };

  return (
    <Sidebar collapsible="icon" side={side} {...props}>
      <SidebarHeader>
        <WorkspaceSwitcher icon={icon} labels={labels.workspace} />
      </SidebarHeader>
      <SidebarContent>
        <NavSearch
          labels={labels.search}
          query={searchQuery}
          onQueryChange={setSearchQuery}
          onlyBookmarks={onlyBookmarks}
          onToggleBookmarks={toggleOnlyBookmarks}
        />
        <NavMain
          items={navItems}
          query={searchQuery}
          notFoundLabel={labels.search.notFound}
          bookmarkLabel={labels.search.bookmarks}
          bookmarkedUrls={bookmarkedUrls}
          onBookmarkToggle={(item) => toggleBookmark(item.url)}
          onlyBookmarks={onlyBookmarks}
        />
      </SidebarContent>
      <SidebarFooter>
        <SidebarStatus labels={labels.status} />
        <NavUser user={navUser} labels={labels.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
