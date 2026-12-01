import { notFound } from "next/navigation";
import { UtensilsCrossedIcon } from "lucide-react";

import { AppSidebar } from "@/components/app-sidebar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { getDictionary } from "@/internalization/dictionaries/shared/dictionary";
import { isActiveLocale } from "@/internalization/localications";

import { OrganizationProvider } from "./organizations/services/OrganizationProvider";
import { navItems } from "./utils/nav-items";
import { ActiveWorkspaceProvider } from "./services/ActiveWorkspaceProvider";
import { UserProvider } from "./services/UserProvider";
import { WorkspaceProvider } from "./workspaces/services/WorkspaceProvider";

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
          <ActiveWorkspaceProvider>
            <SidebarProvider>
              <AppSidebar
                labels={{
                  workspace: {
                    label: dictionary.sidebar.workspace.label,
                    add: dictionary.sidebar.workspace.add,
                  },
                  user: dictionary.sidebar.user,
                  search: dictionary.sidebar.search,
                }}
                workspaces={[
                  {
                    name: dictionary.sidebar.workspace.placeholder.name,
                    description:
                      dictionary.sidebar.workspace.placeholder.description,
                    logo: <UtensilsCrossedIcon className="size-4" />,
                  },
                ]}
                navItems={navItems}
              />
              <SidebarInset>
                <header className="flex h-14 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
                  <div className="flex items-center gap-2 px-4">
                    <SidebarTrigger className="-ms-1" />
                    <Separator
                      orientation="vertical"
                      className="me-2 data-vertical:h-4 data-vertical:self-auto"
                    />
                    <Breadcrumb>
                      <BreadcrumbList>
                        <BreadcrumbItem>
                          <BreadcrumbPage>
                            {dictionary.header.root}
                          </BreadcrumbPage>
                        </BreadcrumbItem>
                      </BreadcrumbList>
                    </Breadcrumb>
                  </div>
                </header>
                {children}
              </SidebarInset>
            </SidebarProvider>
          </ActiveWorkspaceProvider>
        </WorkspaceProvider>
      </OrganizationProvider>
    </UserProvider>
  );
}
