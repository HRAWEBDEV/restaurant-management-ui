import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleProvider } from "@/internalization/LocaleProvider";

import { ActiveWorkspaceContext } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { UserContext } from "@/app/[lang]/(panel)/services/user-context";
import type { PanelUser } from "@/app/[lang]/(panel)/user/services/user-service";
import type {
  GetWorkspaceMembersResponse,
  GetWorkspacesResponse,
  PanelWorkspace,
} from "../../services/workspace-service";
import type { PanelOrganization } from "@/app/[lang]/(panel)/organizations/services/organization-service";

const navigation = vi.hoisted(() => ({
  search: "",
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/fa/mehr/central/workspace-members",
  useRouter: () => ({ replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

vi.mock("../../services/workspace-service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../services/workspace-service")>();

  return {
    ...actual,
    getWorkspaceMembers: vi.fn(),
    removeWorkspaceMember: vi.fn(),
    updateWorkspaceMemberRole: vi.fn(),
  };
});

import {
  getWorkspaceMembers,
  removeWorkspaceMember,
  updateWorkspaceMemberRole,
} from "../../services/workspace-service";
import { WorkspaceContext } from "../../services/workspace-context";
import { WorkspaceMembersTable } from "../WorkspaceMembersTable";

const testOrganizationA: PanelOrganization = {
  id: "org-1",
  name: "رستوران مهر",
  slug: "mehr",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testOrganizationB: PanelOrganization = {
  id: "org-2",
  name: "کافه لین",
  slug: "lean",
  logo: null,
  description: null,
  createdAt: "2026-02-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
};

const testWorkspaceA: PanelWorkspace = {
  id: "workspace-1",
  organizationId: testOrganizationA.id,
  name: "شعبه مرکزی",
  slug: "central",
  description: null,
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const testWorkspaceB: PanelWorkspace = {
  id: "workspace-2",
  organizationId: testOrganizationB.id,
  name: "کافه اصلی",
  slug: "main",
  description: null,
  createdBy: null,
  createdAt: "2026-02-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const aliUser: PanelUser = {
  id: "user-1",
  name: "علی رضایی",
  email: "ali@example.com",
  emailVerified: true,
  image: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  username: "ali.rezaei",
  displayUsername: "ali.rezaei",
  firstName: "علی",
  lastName: "رضایی",
};

const saraUser: PanelUser = {
  ...aliUser,
  id: "user-2",
  name: "سارا احمدی",
  email: "sara@example.com",
  username: "sara.ahmadi",
  displayUsername: "sara.ahmadi",
  firstName: "سارا",
  lastName: "احمدی",
};

const rezaUser: PanelUser = {
  ...aliUser,
  id: "user-3",
  name: "رضا کریمی",
  email: "reza@example.com",
  username: "reza.karimi",
  displayUsername: "reza.karimi",
  firstName: "رضا",
  lastName: "کریمی",
};

// The workspaces list joins each workspace with the viewer's organization
// membership row — Ali owns both organizations.
const testWorkspaceEntries: GetWorkspacesResponse["workspaces"] = [
  {
    workspace: testWorkspaceA,
    organization: testOrganizationA,
    member: {
      id: "org-member-1",
      organizationId: testOrganizationA.id,
      userId: aliUser.id,
      role: "owner",
      joinedAt: "2026-01-01T00:00:00.000Z",
      addedBy: null,
    },
  },
  {
    workspace: testWorkspaceB,
    organization: testOrganizationB,
    member: {
      id: "org-member-2",
      organizationId: testOrganizationB.id,
      userId: aliUser.id,
      role: "owner",
      joinedAt: "2026-02-01T00:00:00.000Z",
      addedBy: null,
    },
  },
];

type FullWorkspaceMember = GetWorkspaceMembersResponse["members"][number];

function buildMember(entry: {
  id: string;
  workspace: PanelWorkspace;
  organization: PanelOrganization;
  user: PanelUser;
  role: "admin" | "member";
  joinedAt: string;
}): FullWorkspaceMember {
  return {
    member: {
      id: entry.id,
      workspaceId: entry.workspace.id,
      organizationMemberId: "org-member-1",
      organizationId: entry.organization.id,
      role: entry.role,
      joinedAt: entry.joinedAt,
      addedBy: null,
    },
    workspace: entry.workspace,
    organization: entry.organization,
    user: entry.user,
    addedByUser: null,
  };
}

const workspaceAMembers: { members: FullWorkspaceMember[] } = {
  members: [
    buildMember({
      id: "ws-member-1",
      workspace: testWorkspaceA,
      organization: testOrganizationA,
      user: aliUser,
      role: "admin",
      joinedAt: "2026-01-01T00:00:00.000Z",
    }),
    buildMember({
      id: "ws-member-2",
      workspace: testWorkspaceA,
      organization: testOrganizationA,
      user: saraUser,
      role: "member",
      joinedAt: "2026-01-05T00:00:00.000Z",
    }),
  ],
};

// Ali owns organization B implicitly, so he is not in the explicit
// workspace membership rows.
const workspaceBMembers: { members: FullWorkspaceMember[] } = {
  members: [
    buildMember({
      id: "ws-member-3",
      workspace: testWorkspaceB,
      organization: testOrganizationB,
      user: rezaUser,
      role: "member",
      joinedAt: "2026-02-01T00:00:00.000Z",
    }),
    buildMember({
      id: "ws-member-4",
      workspace: testWorkspaceB,
      organization: testOrganizationB,
      user: saraUser,
      role: "admin",
      joinedAt: "2026-03-01T00:00:00.000Z",
    }),
  ],
};

type ProvidersProps = {
  workspaces?: GetWorkspacesResponse["workspaces"] | null;
  activeWorkspace?: PanelWorkspace | null;
  activeOrganization?: PanelOrganization | null;
  currentUser?: PanelUser | null;
  children: React.ReactNode;
};

function Providers({
  workspaces = testWorkspaceEntries,
  activeWorkspace = testWorkspaceA,
  activeOrganization = testOrganizationA,
  currentUser = null,
  children,
}: ProvidersProps) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <DictionaryProvider
      activity={activityFa}
        meta={metaFa}
        shared={sharedFa}
        settings={settingsFa}
        shortcuts={shortcutsFa}
      >
        <LocaleProvider locale="fa">
          <UserContext.Provider
            value={{
              user: currentUser,
              isLoading: false,
              isFetching: false,
              isError: false,
              isSuccess: true,
            }}
          >
            <WorkspaceContext.Provider
              value={{
                workspaces,
                isLoading: false,
                isFetching: false,
                isError: false,
                isSuccess: true,
              }}
            >
              <ActiveWorkspaceContext.Provider
                value={{
                  activeOrganization,
                  activeWorkspace,
                  switchToWorkspace: vi.fn(),
                }}
              >
                {children}
              </ActiveWorkspaceContext.Provider>
            </WorkspaceContext.Provider>
          </UserContext.Provider>
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

describe("WorkspaceMembersTable", () => {
  beforeEach(() => {
    navigation.search = "";
    vi.mocked(getWorkspaceMembers).mockImplementation((id) => {
      if (id === testWorkspaceA.id) {
        return Promise.resolve(workspaceAMembers);
      }

      if (id === testWorkspaceB.id) {
        return Promise.resolve(workspaceBMembers);
      }

      return Promise.reject(
        Object.assign(new Error("boom"), {
          isAxiosError: true,
          response: { status: 404 },
        }),
      );
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("fetches only the active workspace's members by default", async () => {
    const { container } = render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    expect(getWorkspaceMembers).toHaveBeenCalledTimes(1);
    expect(getWorkspaceMembers).toHaveBeenCalledWith(testWorkspaceA.id);

    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(2);
    expect(screen.queryByText("رضا کریمی")).not.toBeInTheDocument();
  });

  it("keeps the page skeleton with a linear loading bar while members load", () => {
    vi.mocked(getWorkspaceMembers).mockImplementation(
      () => new Promise(() => {}),
    );

    const { container } = render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    const bar = container.querySelector('[data-slot="linear-loading"]');

    expect(bar).not.toBeNull();
    expect(bar).toHaveAttribute(
      "aria-label",
      sharedFa.workspace.members.loading,
    );
    expect(container.querySelectorAll("tbody tr")).toHaveLength(5);
    expect(container.querySelector('input[type="search"]')).toHaveAttribute(
      "disabled",
    );
  });

  it("pre-selects the workspace passed in the ?workspace query", async () => {
    navigation.search = `workspace=${testWorkspaceB.id}`;

    const { container } = render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("رضا کریمی")).toBeInTheDocument();
    });

    expect(getWorkspaceMembers).toHaveBeenCalledWith(testWorkspaceB.id);

    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(2);
    // Ali has no explicit membership in workspace B.
    expect(screen.queryByText("علی رضایی")).not.toBeInTheDocument();
  });

  it("falls back to the active workspace when the ?workspace query is stale", async () => {
    navigation.search = "workspace=workspace-gone";

    const { container } = render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    expect(getWorkspaceMembers).toHaveBeenCalledWith(testWorkspaceA.id);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  });

  it("requests the selected workspace's members when the filter changes", async () => {
    const { container } = render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    const filter = screen.getByRole("combobox", {
      name: sharedFa.workspace.members.workspaceFilter.label,
    });

    act(() => {
      fireEvent.mouseDown(filter);
    });

    fireEvent.click(
      await screen.findByRole("option", { name: testWorkspaceB.name }),
    );

    await waitFor(() => {
      expect(screen.getByText("رضا کریمی")).toBeInTheDocument();
    });

    expect(getWorkspaceMembers).toHaveBeenCalledWith(testWorkspaceB.id);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(navigation.replace).toHaveBeenCalledWith(
      `/fa/mehr/central/workspace-members?workspace=${testWorkspaceB.id}`,
      { scroll: false },
    );
  });

  it("renders member rows with avatar, role, organization, and joined date", async () => {
    render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    // Avatar fallback initials for Ali (علی رضایی) and Sara (سارا احمدی).
    expect(screen.getByText("عر")).toBeInTheDocument();
    expect(screen.getByText("سا")).toBeInTheDocument();
    expect(
      screen.getByText(sharedFa.workspace.roles.admin),
    ).toBeInTheDocument();
    // The organization column repeats on every row of the workspace.
    expect(screen.getAllByText(testOrganizationA.name)).toHaveLength(2);
    // Only the active workspace's members are shown.
    expect(screen.queryByText(testOrganizationB.name)).not.toBeInTheDocument();
  });

  it("filters members by name or email through the search input", async () => {
    const { container } = render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    fireEvent.change(
      screen.getByRole("searchbox", {
        name: sharedFa.workspace.members.search.placeholder,
      }),
      { target: { value: "sara" } },
    );

    await waitFor(() => {
      expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
    });

    expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    expect(screen.queryByText("علی رضایی")).not.toBeInTheDocument();
  });

  it("shows row actions when the viewer is the workspace's admin, except on their own row", async () => {
    const { container } = render(
      <Providers currentUser={aliUser}>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    const menus = await screen.findAllByRole("button", {
      name: sharedFa.workspace.members.menu.label,
    });
    // Sara's row only — Ali cannot act on his own membership.
    expect(menus).toHaveLength(1);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  });

  it("shows row actions for organization owners without an explicit membership row", async () => {
    navigation.search = `workspace=${testWorkspaceB.id}`;

    render(
      <Providers currentUser={aliUser}>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("رضا کریمی")).toBeInTheDocument();
    });

    // Ali is not an explicit workspace member of workspace B, but he owns
    // its organization — both rows are actionable.
    const menus = await screen.findAllByRole("button", {
      name: sharedFa.workspace.members.menu.label,
    });
    expect(menus).toHaveLength(2);
  });

  it("shows no row actions when the viewer is neither workspace admin nor organization owner", async () => {
    navigation.search = `workspace=${testWorkspaceB.id}`;

    // The workspaces list carries the session user's own organization
    // membership rows; Reza is a plain member in both organizations.
    const rezaWorkspaceEntries: GetWorkspacesResponse["workspaces"] =
      testWorkspaceEntries.map((item) => ({
        ...item,
        member: {
          ...item.member,
          userId: rezaUser.id,
          role: "member" as const,
        },
      }));

    render(
      <Providers
        currentUser={rezaUser}
        workspaces={rezaWorkspaceEntries}
      >
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("رضا کریمی")).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("button", {
        name: sharedFa.workspace.members.menu.label,
      }),
    ).not.toBeInTheDocument();
  });

  it("renders the empty state when the user belongs to no workspace", async () => {
    vi.mocked(getWorkspaceMembers).mockClear();

    render(
      <Providers workspaces={[]} activeWorkspace={null}>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.workspace.list.empty),
      ).toBeInTheDocument();
    });

    expect(getWorkspaceMembers).not.toHaveBeenCalled();
  });

  it("renders the members-empty state when the workspace has no members", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({ members: [] });

    render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.workspace.members.empty),
      ).toBeInTheDocument();
    });
  });

  it("renders the forbidden message when the members request is rejected", async () => {
    vi.mocked(getWorkspaceMembers).mockRejectedValue(
      Object.assign(new Error("boom"), {
        isAxiosError: true,
        response: { status: 401 },
      }),
    );

    render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.workspace.members.errors.forbidden),
      ).toBeInTheDocument();
    });
  });

  it("updates a member's role from the row menu", async () => {
    vi.mocked(updateWorkspaceMemberRole).mockResolvedValue({
      member: workspaceAMembers.members[1].member,
    } as Awaited<ReturnType<typeof updateWorkspaceMemberRole>>);

    render(
      <Providers currentUser={aliUser}>
        <WorkspaceMembersTable />
      </Providers>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.workspace.members.menu.label,
      }),
    );

    fireEvent.click(
      await screen.findByText(sharedFa.workspace.members.menu.changeRole),
    );

    fireEvent.click(
      await screen.findByRole("menuitemradio", {
        name: sharedFa.workspace.roles.admin,
      }),
    );

    await waitFor(() => {
      expect(updateWorkspaceMemberRole).toHaveBeenCalledWith(
        testWorkspaceA.id,
        "ws-member-2",
        { role: "admin" },
      );
    });
  });

  it("removes a member from the row menu after confirmation", async () => {
    vi.mocked(removeWorkspaceMember).mockResolvedValue({
      member: workspaceAMembers.members[1].member,
    } as Awaited<ReturnType<typeof removeWorkspaceMember>>);

    render(
      <Providers currentUser={aliUser}>
        <WorkspaceMembersTable />
      </Providers>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.workspace.members.menu.label,
      }),
    );

    fireEvent.click(
      await screen.findByText(sharedFa.workspace.members.menu.delete),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.workspace.members.removeConfirm.confirm,
      }),
    );

    await waitFor(() => {
      expect(removeWorkspaceMember).toHaveBeenCalledWith(
        testWorkspaceA.id,
        "ws-member-2",
      );
    });
  });

  it("selects and deselects a row when the row is clicked", async () => {
    render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    const saraRow = screen.getByText("سارا احمدی").closest("tr")!;
    expect(saraRow).toHaveAttribute("aria-selected", "false");

    fireEvent.click(saraRow);
    expect(saraRow).toHaveAttribute("aria-selected", "true");
    expect(saraRow).toHaveAttribute("data-state", "selected");

    // Clicking again toggles the selection back off.
    fireEvent.click(saraRow);
    expect(saraRow).toHaveAttribute("aria-selected", "false");
    expect(saraRow).not.toHaveAttribute("data-state");
  });

  it("keeps other rows' selections independent", async () => {
    render(
      <Providers>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    const aliRow = screen.getByText("علی رضایی").closest("tr")!;
    const saraRow = screen.getByText("سارا احمدی").closest("tr")!;

    fireEvent.click(aliRow);
    fireEvent.click(saraRow);

    expect(aliRow).toHaveAttribute("aria-selected", "true");
    expect(saraRow).toHaveAttribute("aria-selected", "true");

    fireEvent.click(aliRow);

    expect(aliRow).toHaveAttribute("aria-selected", "false");
    expect(saraRow).toHaveAttribute("aria-selected", "true");
  });

  it("does not toggle selection when the row menu opens", async () => {
    render(
      <Providers currentUser={aliUser}>
        <WorkspaceMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    // The menu only renders on rows the admin can act on — Sara's row,
    // since Ali cannot act on his own membership.
    const saraRow = screen.getByText("سارا احمدی").closest("tr")!;

    fireEvent.click(
      within(saraRow).getByRole("button", {
        name: sharedFa.workspace.members.menu.label,
      }),
    );

    expect(saraRow).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
