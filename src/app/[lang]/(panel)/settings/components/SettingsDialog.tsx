"use client";

import * as React from "react";

import { useDirection } from "@/components/ui/direction";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { useDictionary } from "@/services/dictionary-context";
import {
  SETTINGS_PANELS,
  useSettings,
  type SettingsPanel,
} from "@/app/[lang]/(panel)/settings/services/settings-context";
import { getSettingsPanelIcon } from "@/app/[lang]/(panel)/settings/utils/panel-icon";
import { OrganizationForm } from "@/app/[lang]/(panel)/organizations/components/OrganizationForm";
import { OrganizationMembersList } from "@/app/[lang]/(panel)/organizations/components/OrganizationMembersList";
import { UserForm } from "@/app/[lang]/(panel)/user/components/UserForm";
import { WorkspaceForm } from "@/app/[lang]/(panel)/workspaces/components/WorkspaceForm";
import { WorkspaceMembersList } from "@/app/[lang]/(panel)/workspaces/components/WorkspaceMembersList";
import { AppearanceForm } from "./appearance/AppearanceForm";
import { DevicesList } from "./devices/DevicesList";
import { LanguageRegionForm } from "./language-region/LanguageRegionForm";
import { ShortcutsForm } from "./shortcuts/ShortcutsForm";
import { InboxList } from "./inbox/InboxList";
import { RolesAccessPanel } from "./roles/RolesAccessPanel";

type SettingsNavItem = {
  panel: SettingsPanel;
  name: string;
  icon: React.ReactNode;
};

function useSettingsNavItems(): SettingsNavItem[] {
  const {
    settings: { panels },
  } = useDictionary();

  return SETTINGS_PANELS.map((panel) => ({
    panel,
    name: panels[panel],
    icon: getSettingsPanelIcon(panel),
  }));
}

function SettingsDialog() {
  const { isOpen, activePanel, close, setActivePanel } = useSettings();
  const navItems = useSettingsNavItems();
  const { settings } = useDictionary();
  const { activeWorkspace, activeOrganization } = useActiveWorkspace();
  const direction = useDirection();
  const side = direction === "rtl" ? "right" : "left";

  const renderNavItems = () =>
    navItems.map((item) => (
      <SidebarMenuItem key={item.panel} className="shrink-0">
        <SidebarMenuButton
          isActive={item.panel === activePanel}
          onClick={() => setActivePanel(item.panel)}
          className="min-h-9 [&_svg]:size-5 data-active:bg-primary data-active:text-primary-foreground data-active:hover:bg-primary data-active:hover:text-primary-foreground"
        >
          {item.icon}
          <span>{item.name}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          close();
        }
      }}
    >
      <DialogContent className="overflow-hidden p-0 max-md:w-full! max-md:max-w-none! max-md:rounded-none md:max-w-[700px] lg:max-w-[800px] flex flex-col overflow-hidden h-[100dvh] md:h-[min(35rem,95dvh)]">
        <DialogTitle className="sr-only">{settings.title}</DialogTitle>
        <DialogDescription className="sr-only">
          {settings.description}
        </DialogDescription>
        <SidebarProvider className="min-h-0 overflow-hidden grow">
          <Sidebar
            collapsible="none"
            className="hidden md:flex dark:bg-neutral-800"
            side={side}
          >
            <SidebarContent className="h-full">
              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>{renderNavItems()}</SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>
          <main className="flex flex-1 flex-col overflow-hidden">
            <nav className="shrink-0 border-b p-2 md:hidden overflow-x-auto overscroll-x-contain">
              <SidebarMenu className="flex-row gap-1">
                {renderNavItems()}
              </SidebarMenu>
            </nav>
            <section className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
              {activePanel === "user" ? (
                <div className="w-[min(25rem,100%)] mx-auto">
                  <UserForm />
                </div>
              ) : null}
              {activePanel === "devices" ? <DevicesList /> : null}
              {activePanel === "inbox" ? <InboxList /> : null}
              {activePanel === "organization" ? (
                <div className="w-[min(25rem,100%)] mx-auto">
                  <OrganizationForm organizationId={activeOrganization?.id ?? null} />
                </div>
              ) : null}
              {activePanel === "organizationMembers" ? (
                <OrganizationMembersList />
              ) : null}
              {activePanel === "workspace" ? (
                <div className="w-[min(25rem,100%)] mx-auto">
                  <WorkspaceForm workspaceId={activeWorkspace?.id ?? null} />
                </div>
              ) : null}
              {activePanel === "workspaceMembers" ? (
                <WorkspaceMembersList />
              ) : null}
              {activePanel === "rolesAccess" ? <RolesAccessPanel /> : null}
              {activePanel === "appearance" ? (
                <div className="w-[min(25rem,100%)] mx-auto">
                  <AppearanceForm />
                </div>
              ) : null}
              {activePanel === "languageRegion" ? (
                <div className="w-[min(25rem,100%)] mx-auto">
                  <LanguageRegionForm />
                </div>
              ) : null}
              {activePanel === "shortcuts" ? (
                <div className="w-[min(25rem,100%)] mx-auto">
                  <ShortcutsForm />
                </div>
              ) : null}
            </section>
          </main>
        </SidebarProvider>
      </DialogContent>
    </Dialog>
  );
}

export { SettingsDialog };
