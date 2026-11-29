"use client"

import * as React from "react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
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

export type NavUserUser = {
  name: string
  email: string
  avatar?: string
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
  }
}

export type PanelSidebarProps = React.ComponentProps<typeof Sidebar> & {
  labels: PanelSidebarLabels
  workspaces: WorkspaceSwitcherWorkspace[]
  navItems: NavMainItem[]
  user: NavUserUser
}

export function AppSidebar({
  labels,
  workspaces,
  navItems,
  user,
  ...props
}: PanelSidebarProps) {
  const direction = useDirection()
  const side = direction === "rtl" ? "right" : "left"

  return (
    <Sidebar collapsible="icon" side={side} {...props}>
      <SidebarHeader>
        <WorkspaceSwitcher workspaces={workspaces} labels={labels.workspace} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} label={labels.nav} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} labels={labels.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
