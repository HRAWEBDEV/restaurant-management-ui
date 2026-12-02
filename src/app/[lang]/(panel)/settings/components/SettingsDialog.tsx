"use client";

import * as React from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useDirection } from "@/components/ui/direction";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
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
  const {
    settings: { title, description, panels },
  } = useDictionary();
  const direction = useDirection();
  const side = direction === "rtl" ? "right" : "left";
  const activePanelName = activePanel ? panels[activePanel] : title;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          close();
        }
      }}
    >
      <DialogContent className="overflow-hidden p-0 md:max-h-[500px] md:max-w-[700px] lg:max-w-[800px]">
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">
          {description}
        </DialogDescription>
        <SidebarProvider className="items-start">
          <Sidebar collapsible="none" className="hidden md:flex" side={side}>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {navItems.map((item) => (
                      <SidebarMenuItem key={item.panel}>
                        <SidebarMenuButton
                          isActive={item.panel === activePanel}
                          onClick={() => setActivePanel(item.panel)}
                        >
                          {item.icon}
                          <span>{item.name}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>
          <main className="flex h-[480px] flex-1 flex-col overflow-hidden">
            <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
              <div className="flex items-center gap-2 px-4">
                <Breadcrumb>
                  <BreadcrumbList>
                    <BreadcrumbItem className="hidden md:block">
                      <BreadcrumbPage>{title}</BreadcrumbPage>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator className="hidden md:block" />
                    <BreadcrumbItem>
                      <BreadcrumbPage>{activePanelName}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>
              </div>
            </header>
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 pt-0">
              {Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-video max-w-3xl rounded-xl bg-muted/50"
                />
              ))}
            </div>
          </main>
        </SidebarProvider>
      </DialogContent>
    </Dialog>
  );
}

export { SettingsDialog };
