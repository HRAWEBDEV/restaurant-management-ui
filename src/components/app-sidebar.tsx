"use client"

import * as React from "react"

import { useUser } from "@/app/[lang]/(panel)/services/user-context"

import { NavMain } from "@/components/nav-main"
import {
  NavUser,
  type NavUserPlaceholder,
  type NavUserUser,
} from "@/components/nav-user"
import { WorkspaceSwitcher } from "@/components/workspace-switcher"
import { useDirection } from "@/components/ui/direction"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

export type WorkspaceSwitcherWorkspace = {
  name: string
  description: string
  logo: React.ReactNode
}

export type NavMainSubItem = {
  title: string
  url: string
}

export type NavMainItem = {
  title: string
  url: string
  icon: React.ReactNode
  isActive?: boolean
  items?: NavMainSubItem[]
}

export type PanelSidebarLabels = {
  workspace: {
    label: string
    add: string
  }
  nav: string
  user: {
    account: string
    notifications: string
    logout: string
    placeholder: NavUserPlaceholder
  }
}

export type PanelSidebarProps = React.ComponentProps<typeof Sidebar> & {
  labels: PanelSidebarLabels
  workspaces: WorkspaceSwitcherWorkspace[]
  navItems: NavMainItem[]
}

export function AppSidebar({
  labels,
  workspaces,
  navItems,
  ...props
}: PanelSidebarProps) {
  const direction = useDirection()
  const side = direction === "rtl" ? "right" : "left"
  const { user } = useUser()

  const navUser: NavUserUser = {
    name: user?.name ?? labels.user.placeholder.name,
    email: user?.email ?? labels.user.placeholder.email,
    avatar: user?.image ?? undefined,
  }

  return (
    <Sidebar collapsible="icon" side={side} {...props}>
      <SidebarHeader>
        <WorkspaceSwitcher workspaces={workspaces} labels={labels.workspace} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} label={labels.nav} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={navUser} labels={labels.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
