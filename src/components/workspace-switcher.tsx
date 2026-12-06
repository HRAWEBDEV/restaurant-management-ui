"use client";

import * as React from "react";

import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useWorkspaces } from "@/app/[lang]/(panel)/workspaces/services/workspace-context";
import { WorkspaceDialog } from "@/app/[lang]/(panel)/workspaces/components/WorkspaceDialog";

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
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";

export type WorkspaceSwitcherLabels = {
  label: string;
  add: string;
};

export type WorkspaceSwitcherProps = {
  icon: React.ReactNode;
  labels: WorkspaceSwitcherLabels;
};

function WorkspaceSwitcher({ icon, labels }: WorkspaceSwitcherProps) {
  const { isMobile } = useSidebar();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const { activeOrganization, activeWorkspace, switchToWorkspace } =
    useActiveWorkspace();
  const { workspaces } = useWorkspaces();
  const { canOrganization } = usePermissions();
  const canCreateWorkspace = canOrganization("workspace:create");

  if (!activeWorkspace) {
    return null;
  }

  const items = (workspaces ?? []).map((item) => ({
    workspaceId: item.workspace.id,
    organizationId: item.organization.id,
    name: item.workspace.name,
    description: item.workspace.description ?? item.organization.name,
    isActive: item.workspace.id === activeWorkspace.id,
  }));

  const activeDescription =
    activeWorkspace.description ?? activeOrganization?.name ?? null;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
              />
            }
          >
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              {icon}
            </div>
            <div className="grid flex-1 text-start text-sm leading-tight">
              <span className="truncate font-medium">
                {activeWorkspace.name}
              </span>
              <span className="truncate text-xs">{activeDescription}</span>
            </div>
            <ChevronsUpDownIcon className="ms-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-60"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                {labels.label}
              </DropdownMenuLabel>
              {items.map((workspace) => (
                <DropdownMenuItem
                  key={workspace.workspaceId}
                  onClick={() =>
                    switchToWorkspace(
                      workspace.organizationId,
                      workspace.workspaceId,
                    )
                  }
                  className="gap-2 p-2"
                >
                  <div className="flex size-6 items-center justify-center rounded-md border">
                    {icon}
                  </div>
                  <div className="grid flex-1 text-start text-sm leading-tight">
                    <span className="truncate font-medium">
                      {workspace.name}
                    </span>
                    <span className="truncate text-xs">
                      {workspace.description}
                    </span>
                  </div>
                  {workspace.isActive ? (
                    <CheckIcon className="me-auto size-4" />
                  ) : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            {canCreateWorkspace ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    className="gap-2 p-2"
                    onClick={() => setIsCreateDialogOpen(true)}
                  >
                    <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                      <PlusIcon className="size-4" />
                    </div>
                    <div className="font-medium text-muted-foreground">
                      {labels.add}
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
        <WorkspaceDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
        />
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export { WorkspaceSwitcher };
