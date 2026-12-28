import { Suspense } from "react";
import { notFound } from "next/navigation";
import { UtensilsCrossedIcon } from "lucide-react";

import { AppSidebar } from "@/components/app-sidebar";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { getDictionary } from "@/internalization/dictionaries/shared/dictionary";
import { isActiveLocale } from "@/internalization/localications";

import { OrganizationProvider } from "./organizations/services/OrganizationProvider";
import { getNavItems } from "./utils/nav-items";
import { ActiveWorkspaceProvider } from "./services/ActiveWorkspaceProvider";
import { PermissionsProvider } from "./services/PermissionsProvider";
import { EventStreamProvider } from "./services/event-stream/EventStreamProvider";
import { BookmarksProvider } from "./services/BookmarksProvider";
import { UserProvider } from "./services/UserProvider";
import { HistoryProvider } from "./services/HistoryProvider";
import { SettingsProvider } from "./settings/services/SettingsProvider";
import { WorkspaceProvider } from "./workspaces/services/WorkspaceProvider";
import { HeaderTools } from "./components/HeaderTools";
import { HeaderBackButton } from "./components/HeaderBackButton";
import { GlobalShortcuts } from "./components/GlobalShortcuts";
import { PanelBreadcrumb } from "./components/PanelBreadcrumb";

export default async function PanelLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  const dictionary = getDictionary(lang);

  return (
    <UserProvider>
      <OrganizationProvider>
        <WorkspaceProvider>
          <Suspense fallback={null}>
            <HistoryProvider>
              <ActiveWorkspaceProvider>
                <PermissionsProvider>
                  <EventStreamProvider>
                    <BookmarksProvider>
                      <SettingsProvider>
                        <SidebarProvider className="h-svh overflow-hidden">
                          <GlobalShortcuts />
                          <AppSidebar
                            labels={{
                              workspace: {
                                label: dictionary.sidebar.workspace.label,
                                add: dictionary.sidebar.workspace.add,
                              },
                              user: dictionary.sidebar.user,
                              search: dictionary.sidebar.search,
                              status: dictionary.sidebar.status,
                            }}
                            icon={<UtensilsCrossedIcon className="size-4" />}
                            navItems={getNavItems(dictionary.sidebar.main)}
                          />
                          <SidebarInset className="min-h-0 overflow-hidden">
                            <header
                              data-slot="panel-header"
                              className="flex h-14 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12"
                            >
                              <div className="flex items-center gap-2 px-4">
                                <SidebarTrigger
                                  size="icon-lg"
                                  className="-ms-1 rounded-full [&_svg]:size-5"
                                />
                                <HeaderBackButton
                                  label={dictionary.header.back}
                                />
                                <Separator
                                  orientation="vertical"
                                  className="me-2 data-vertical:h-4 data-vertical:self-auto"
                                />
                                <PanelBreadcrumb
                                  items={getNavItems(dictionary.sidebar.main)}
                                  rootLabel={dictionary.header.root}
                                />
                              </div>
                              <HeaderTools
                                labels={{
                                  locale: dictionary.header.tools.locale,
                                  theme: dictionary.header.tools.theme,
                                }}
                              />
                            </header>
                            <main
                              data-slot="panel-content"
                              className="flex min-h-0 flex-1 flex-col overflow-y-auto"
                            >
                              {children}
                            </main>
                          </SidebarInset>
                        </SidebarProvider>
                      </SettingsProvider>
                    </BookmarksProvider>
                  </EventStreamProvider>
                </PermissionsProvider>
              </ActiveWorkspaceProvider>
            </HistoryProvider>
          </Suspense>
        </WorkspaceProvider>
      </OrganizationProvider>
    </UserProvider>
  );
}
