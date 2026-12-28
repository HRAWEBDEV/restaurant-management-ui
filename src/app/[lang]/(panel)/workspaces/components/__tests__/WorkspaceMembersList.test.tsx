import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";
import { UserContext } from "@/app/[lang]/(panel)/services/user-context";
import type { PanelUser } from "@/app/[lang]/(panel)/user/services/user-service";
import type {
  GetWorkspaceMembersResponse,
  PanelWorkspace,
} from "../../services/workspace-service";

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
import { WorkspaceMembersList } from "../WorkspaceMembersList";

const testWorkspace: PanelWorkspace = {
  id: "workspace-1",
  organizationId: "org-1",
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

const testUser = {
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

const testMember: GetWorkspaceMembersResponse["members"][number] = {
  member: {
    id: "workspace-member-1",
    workspaceId: "workspace-1",
    organizationMemberId: "member-1",
    organizationId: "org-1",
    role: "admin",
    joinedAt: "2026-01-01T00:00:00.000Z",
    addedBy: null,
  },
  workspace: testWorkspace,
  organization: {
    id: "org-1",
    name: "رستوران مهر",
    slug: "mehr",
    logo: null,
    description: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  user: testUser,
  addedByUser: null,
};

type ProvidersProps = {
  workspace?: PanelWorkspace | null;
  currentUser?: PanelUser | null;
  workspaceRole?: "admin" | "member";
  children: React.ReactNode;
};

function Providers({
  workspace = testWorkspace,
  currentUser = null,
  workspaceRole = "admin",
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
            <ActiveWorkspaceContext.Provider
              value={{
                activeOrganization: null,
                activeWorkspace: workspace,
                switchToWorkspace: vi.fn(),
              }}
            >
              <PermissionsContext.Provider
                value={createPermissionsContextValue({ workspaceRole })}
              >
                {children}
              </PermissionsContext.Provider>
            </ActiveWorkspaceContext.Provider>
          </UserContext.Provider>
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

describe("WorkspaceMembersList", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders nothing without an active workspace", () => {
    const { container } = render(
      <Providers workspace={null}>
        <WorkspaceMembersList />
      </Providers>,
    );

    expect(container).toBeEmptyDOMElement();
    expect(getWorkspaceMembers).not.toHaveBeenCalled();
  });

  it("renders member cards with user, role, and joined date", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember],
    });

    const { container } = render(
      <Providers>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    expect(screen.getByText("ali@example.com")).toBeInTheDocument();
    expect(
      screen.getByText(sharedFa.workspace.roles.admin),
    ).toBeInTheDocument();

    const cards = container.querySelectorAll("[role='listitem']");
    expect(cards).toHaveLength(1);

    const menuButton = screen.getByRole("button", {
      name: sharedFa.workspace.members.menu.label,
    });
    expect(menuButton).toBeInTheDocument();
  });

  it("filters members by name or email through the search input", async () => {
    const secondMember: GetWorkspaceMembersResponse["members"][number] = {
      ...testMember,
      member: {
        ...testMember.member,
        id: "workspace-member-2",
      },
      user: {
        ...testMember.user,
        id: "user-2",
        firstName: "سارا",
        lastName: "محمدی",
        email: "sara@example.com",
      },
    };
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember, secondMember],
    });

    const { container } = render(
      <Providers>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(2);

    const searchInput = screen.getByLabelText(
      sharedFa.workspace.members.search.placeholder,
    );

    fireEvent.change(searchInput, { target: { value: "سارا" } });

    expect(screen.getByText("سارا محمدی")).toBeInTheDocument();
    expect(screen.queryByText("علی رضایی")).not.toBeInTheDocument();
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(1);

    fireEvent.change(searchInput, { target: { value: "sara@example.com" } });

    expect(screen.getByText("سارا محمدی")).toBeInTheDocument();
    expect(screen.queryByText("علی رضایی")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "نادر" } });

    expect(
      screen.getByText(sharedFa.workspace.members.search.notFound),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(0);
  });

  it("filters members by role through the role combobox", async () => {
    const memberMember: GetWorkspaceMembersResponse["members"][number] = {
      ...testMember,
      member: {
        ...testMember.member,
        id: "workspace-member-2",
        role: "member",
      },
      user: {
        ...testMember.user,
        id: "user-2",
        firstName: "سارا",
        lastName: "محمدی",
        email: "sara@example.com",
      },
    };
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember, memberMember],
    });

    const { container } = render(
      <Providers>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(2);

    act(() => {
      fireEvent.mouseDown(
        screen.getByRole("combobox", {
          name: sharedFa.workspace.members.roleFilter.label,
        }),
      );
    });

    fireEvent.click(
      await screen.findByRole("option", {
        name: sharedFa.workspace.roles.member,
      }),
    );

    expect(screen.getByText("سارا محمدی")).toBeInTheDocument();
    expect(screen.queryByText("علی رضایی")).not.toBeInTheDocument();
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(1);

    act(() => {
      fireEvent.mouseDown(
        screen.getByRole("combobox", {
          name: sharedFa.workspace.members.roleFilter.label,
        }),
      );
    });

    fireEvent.click(
      await screen.findByRole("option", {
        name: sharedFa.workspace.members.roleFilter.all,
      }),
    );

    expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(2);
  });

  it("removes the member through the menu delete item", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember],
    });
    vi.mocked(removeWorkspaceMember).mockResolvedValue({
      member: testMember.member,
    });

    render(
      <Providers>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: sharedFa.workspace.members.menu.label,
        }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.workspace.members.menu.label,
      }),
    );

    const deleteItem = await screen.findByText(
      sharedFa.workspace.members.menu.delete,
    );
    fireEvent.click(deleteItem);

    await waitFor(() => {
      expect(
        screen.getByText(
          sharedFa.workspace.members.removeConfirm.description,
        ),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.workspace.members.removeConfirm.confirm,
      }),
    );

    await waitFor(() => {
      expect(removeWorkspaceMember).toHaveBeenCalledWith(
        "workspace-1",
        "workspace-member-1",
      );
    });
  });

  it("does not remove the member when the confirmation is canceled", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember],
    });

    render(
      <Providers>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: sharedFa.workspace.members.menu.label,
        }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.workspace.members.menu.label,
      }),
    );

    const deleteItem = await screen.findByText(
      sharedFa.workspace.members.menu.delete,
    );
    fireEvent.click(deleteItem);

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.workspace.members.removeConfirm.cancel,
      }),
    );

    await waitFor(() => {
      expect(
        screen.queryByText(
          sharedFa.workspace.members.removeConfirm.description,
        ),
      ).not.toBeInTheDocument();
    });

    expect(removeWorkspaceMember).not.toHaveBeenCalled();
  });

  it("changes the member role through the menu role submenu", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember],
    });
    vi.mocked(updateWorkspaceMemberRole).mockResolvedValue({
      member: testMember.member,
    });

    render(
      <Providers>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: sharedFa.workspace.members.menu.label,
        }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.workspace.members.menu.label,
      }),
    );

    const changeRoleTrigger = await screen.findByText(
      sharedFa.workspace.members.menu.changeRole,
    );
    fireEvent.click(changeRoleTrigger);

    const memberRole = await screen.findByText(
      sharedFa.workspace.roles.member,
    );
    fireEvent.click(memberRole);

    await waitFor(() => {
      expect(updateWorkspaceMemberRole).toHaveBeenCalledWith(
        "workspace-1",
        "workspace-member-1",
        { role: "member" },
      );
    });
  });

  it("highlights the signed-in user's card", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember],
    });

    const { container } = render(
      <Providers currentUser={testUser}>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    const ownCard = container.querySelector("[data-own]");
    expect(ownCard).not.toBeNull();
  });

  it("does not highlight other members' cards", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember],
    });

    const { container } = render(
      <Providers currentUser={{ ...testUser, id: "someone-else" }}>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    expect(container.querySelector("[data-own]")).toBeNull();
  });

  it("renders the empty state when there are no members", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({ members: [] });

    render(
      <Providers>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.workspace.members.empty),
      ).toBeInTheDocument();
    });
  });

  it("renders the generic error message when the request fails", async () => {
    vi.mocked(getWorkspaceMembers).mockRejectedValue(new Error("boom"));

    render(
      <Providers>
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.workspace.members.errors.generic),
      ).toBeInTheDocument();
    });
  });

  it("hides the member menu without member-management permissions", async () => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [testMember],
    });

    render(
      <Providers workspaceRole="member">
        <WorkspaceMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("button", {
        name: sharedFa.workspace.members.menu.label,
      }),
    ).not.toBeInTheDocument();
  });
});
