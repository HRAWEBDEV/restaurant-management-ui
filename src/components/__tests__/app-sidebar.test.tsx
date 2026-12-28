import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DirectionProvider } from "@/components/ui/direction";
import { SidebarProvider } from "@/components/ui/sidebar";
import { ShieldIcon } from "lucide-react";
import {
  ActiveWorkspaceContext,
  type ActiveWorkspaceContextValue,
} from "@/app/[lang]/(panel)/services/active-workspace-context";
import {
  UserContext,
  type UserContextValue,
} from "@/app/[lang]/(panel)/services/user-context";
import {
  BookmarksContext,
  type BookmarksContextValue,
} from "@/app/[lang]/(panel)/services/bookmarks-context";
import {
  PermissionsContext,
  type PermissionsContextValue,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";
import { SettingsProvider } from "@/app/[lang]/(panel)/settings/services/SettingsProvider";
import {
  WorkspaceContext,
  type WorkspaceContextValue,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-context";
import type { PanelOrganization } from "@/app/[lang]/(panel)/organizations/services/organization-service";
import type { GetWorkspacesResponse } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import type { PanelWorkspace } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import fa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import {
  LocaleContext,
  type LocaleContextValue,
} from "@/internalization/locale-context";
import { localeNames } from "@/internalization/localications";

import { AppSidebar, type NavMainItem } from "../app-sidebar";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/fa/restaurant/main-branch",
}));

const organization: PanelOrganization = {
  id: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
  name: "Restaurant",
  slug: "restaurant",
  logo: null,
  description: null,
  createdAt: "",
  updatedAt: "",
};

const workspace: PanelWorkspace = {
  id: "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01",
  organizationId: organization.id,
  name: "Main Branch",
  slug: "main-branch",
  description: null,
  createdBy: null,
  createdAt: "",
  updatedAt: "",
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const member: GetWorkspacesResponse["workspaces"][number]["member"] = {
  id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
  organizationId: organization.id,
  userId: "user-1",
  role: "owner",
  joinedAt: "",
  addedBy: null,
};

const props = {
  labels: {
    workspace: {
      label: fa.sidebar.workspace.label,
      add: fa.sidebar.workspace.add,
    },
    user: fa.sidebar.user,
    search: fa.sidebar.search,
    status: fa.sidebar.status,
  },
  icon: <ShieldIcon />,
  navItems: [],
};

const emptyUserContextValue: UserContextValue = {
  user: null,
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

const emptyWorkspaceContextValue: WorkspaceContextValue = {
  workspaces: null,
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

const emptyActiveWorkspaceContextValue: ActiveWorkspaceContextValue = {
  activeOrganization: null,
  activeWorkspace: null,
  switchToWorkspace: () => {},
};

const emptyBookmarksContextValue: BookmarksContextValue = {
  bookmarkedUrls: new Set<string>(),
  isBookmarked: () => false,
  toggleBookmark: () => {},
};

const navItems: NavMainItem[] = [
  {
    title: fa.sidebar.main.diningView,
    url: "dining-view",
    permission: "floor:read",
  },
  {
    title: fa.sidebar.main.menu,
    url: "menu",
    permission: "catalog:read",
  },
  { title: fa.sidebar.main.settings, url: "settings" },
];

const localeContextValue: LocaleContextValue = {
  locale: "fa",
  ...localeNames.fa,
  userLocaleTimeZone: "Asia/Tehran",
};

type RenderSidebarOptions = {
  user?: UserContextValue["user"];
  workspaces?: WorkspaceContextValue["workspaces"];
  activeOrganization?: PanelOrganization | null;
  activeWorkspace?: PanelWorkspace | null;
  direction?: "rtl" | "ltr";
  permissions?: PermissionsContextValue;
  navItems?: NavMainItem[];
};

function TestProviders({
  children,
  user = null,
  workspaces = null,
  activeOrganization = null,
  activeWorkspace = null,
  direction = "rtl",
  permissions = createPermissionsContextValue(),
}: RenderSidebarOptions & { children: ReactNode }) {
  const queryClient = new QueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={fa} settings={settingsFa}
  shortcuts={shortcutsFa}>
        <LocaleContext.Provider value={localeContextValue}>
          <UserContext.Provider value={{ ...emptyUserContextValue, user }}>
            <WorkspaceContext.Provider
              value={{ ...emptyWorkspaceContextValue, workspaces }}
            >
              <ActiveWorkspaceContext.Provider
                value={{
                  ...emptyActiveWorkspaceContextValue,
                  activeOrganization,
                  activeWorkspace,
                }}
              >
                <BookmarksContext.Provider value={emptyBookmarksContextValue}>
                  <PermissionsContext.Provider value={permissions}>
                    <DirectionProvider direction={direction}>
                      <SettingsProvider>
                        <SidebarProvider>{children}</SidebarProvider>
                      </SettingsProvider>
                    </DirectionProvider>
                  </PermissionsContext.Provider>
                </BookmarksContext.Provider>
              </ActiveWorkspaceContext.Provider>
            </WorkspaceContext.Provider>
          </UserContext.Provider>
        </LocaleContext.Provider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

function renderSidebar({
  user = null,
  workspaces = null,
  activeOrganization = null,
  activeWorkspace = null,
  permissions,
  navItems,
}: RenderSidebarOptions = {}) {
  return render(
    <TestProviders
      user={user}
      workspaces={workspaces}
      activeOrganization={activeOrganization}
      activeWorkspace={activeWorkspace}
      permissions={permissions}
    >
      <AppSidebar {...props} navItems={navItems ?? props.navItems} />
    </TestProviders>
  );
}

test("renders the active workspace name with the organization as fallback description", () => {
  const { unmount } = renderSidebar({
    workspaces: [{ workspace, organization, member }],
    activeOrganization: organization,
    activeWorkspace: workspace,
  });

  expect(screen.getAllByText("Main Branch").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Restaurant").length).toBeGreaterThan(0);
  unmount();
});

test("renders a labeled search box in the sidebar content", () => {
  const { container, unmount } = renderSidebar();

  const content = container.querySelector('[data-slot="sidebar-content"]');
  expect(content).not.toBeNull();
  expect(
    within(content as HTMLElement).getByRole("searchbox", {
      name: fa.sidebar.search.placeholder,
    })
  ).toBeInTheDocument();
  unmount();
});

test("renders the fetched user name and email", () => {
  const { unmount } = renderSidebar({
    user: {
      id: "1",
      name: "حمید ویسکرمی",
      email: "hamid@example.com",
      emailVerified: true,
      image: null,
      createdAt: "",
      updatedAt: "",
      username: null,
      displayUsername: null,
      firstName: "حمید",
      lastName: "ویسکرمی",
    },
  });

  expect(screen.getAllByText("حمید ویسکرمی").length).toBeGreaterThan(0);
  expect(screen.getAllByText("hamid@example.com").length).toBeGreaterThan(0);
  unmount();
});

test("opens the settings dialog with the user account item from the nav user menu", async () => {
  const { unmount } = renderSidebar({
    user: {
      id: "1",
      name: "حمید ویسکرمی",
      email: "hamid@example.com",
      emailVerified: true,
      image: null,
      createdAt: "",
      updatedAt: "",
      username: null,
      displayUsername: null,
      firstName: "حمید",
      lastName: "ویسکرمی",
    },
  });

  fireEvent.click(screen.getByRole("button", { name: /حمید ویسکرمی/ }));
  fireEvent.click(await screen.findByRole("menuitem", { name: fa.sidebar.user.account }));

  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  const navButtons = await screen.findAllByRole("button", {
    name: settingsFa.panels.user,
  });
  expect(navButtons).toHaveLength(2);
  expect(
    navButtons.every((button) => button.getAttribute("data-active") !== null)
  ).toBe(true);
  unmount();
});

test("renders on the right side in RTL and left side in LTR", () => {
  const rtl = renderSidebar();

  expect(
    rtl.container.querySelector('[data-slot="sidebar"]')
  ).toHaveAttribute("data-side", "right");
  rtl.unmount();

  const ltr = render(
    <TestProviders direction="ltr">
      <AppSidebar {...props} />
    </TestProviders>
  );

  expect(
    ltr.container.querySelector('[data-slot="sidebar"]')
  ).toHaveAttribute("data-side", "left");
  ltr.unmount();
});

test("renders nothing in the header when no active workspace exists", () => {
  const { container } = renderSidebar();

  const header = container.querySelector('[data-slot="sidebar-header"]');
  expect(header).toBeDefined();
  expect(header?.children).toHaveLength(0);
});

test("hides permission-gated nav items the workspace role cannot open", () => {
  // Workspace members hold no floor or catalog grants in the engine's role
  // maps, which the permissions stub mirrors; ungated items stay visible.
  const { unmount } = renderSidebar({
    permissions: createPermissionsContextValue({ workspaceRole: "member" }),
    navItems,
  });

  expect(screen.getByText(fa.sidebar.main.settings)).toBeVisible();
  expect(screen.queryByText(fa.sidebar.main.diningView)).not.toBeInTheDocument();
  expect(screen.queryByText(fa.sidebar.main.menu)).not.toBeInTheDocument();
  unmount();
});

test("shows permission-gated nav items the workspace role can open", () => {
  const { unmount } = renderSidebar({ navItems });

  expect(screen.getByText(fa.sidebar.main.diningView)).toBeVisible();
  expect(screen.getByText(fa.sidebar.main.menu)).toBeVisible();
  expect(screen.getByText(fa.sidebar.main.settings)).toBeVisible();
  unmount();
});
