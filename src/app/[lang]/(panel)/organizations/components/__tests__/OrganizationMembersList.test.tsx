import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  GetOrganizationMembersResponse,
  PanelOrganization,
} from "../../services/organization-service";
import type {
  GetWorkspaceMembersResponse,
  PanelWorkspace,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-service";

vi.mock("../../services/organization-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/organization-service")
    >();

  return {
    ...actual,
    getOrganizationMembers: vi.fn(),
    removeOrganizationMember: vi.fn(),
    updateOrganizationMemberRole: vi.fn(),
  };
});

vi.mock(
  "@/app/[lang]/(panel)/workspaces/services/workspace-service",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/app/[lang]/(panel)/workspaces/services/workspace-service")
      >();

    return {
      ...actual,
      getWorkspaceMembers: vi.fn(),
      addWorkspaceMember: vi.fn(),
    };
  },
);

import {
  getOrganizationMembers,
  removeOrganizationMember,
  updateOrganizationMemberRole,
} from "../../services/organization-service";
import {
  addWorkspaceMember,
  getWorkspaceMembers,
} from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import { OrganizationMembersList } from "../OrganizationMembersList";

const testOrganization: PanelOrganization = {
  id: "org-1",
  name: "رستوران مهر",
  slug: "mehr",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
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

const fullMember: GetOrganizationMembersResponse["members"][number] = {
  member: {
    id: "member-1",
    organizationId: "org-1",
    userId: "user-1",
    role: "owner",
    joinedAt: "2026-01-01T00:00:00.000Z",
    addedBy: null,
  },
  organization: testOrganization,
  user: testUser,
  addedByUser: null,
};

const limitedMember: GetOrganizationMembersResponse["members"][number] = {
  user: {
    firstName: "سارا",
    lastName: "احمدی",
    email: "sara@example.com",
  },
};

const testWorkspace: PanelWorkspace = {
  id: "ws-1",
  organizationId: "org-1",
  name: "فضای کاری اصلی",
  slug: "main",
  description: null,
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const workspaceMemberEntry: GetWorkspaceMembersResponse["members"][number] = {
  member: {
    id: "ws-member-1",
    workspaceId: "ws-1",
    organizationMemberId: "member-1",
    organizationId: "org-1",
    role: "member",
    joinedAt: "2026-01-02T00:00:00.000Z",
    addedBy: null,
  },
  workspace: testWorkspace,
  organization: testOrganization,
  user: testUser,
  addedByUser: null,
};

type ProvidersProps = {
  organization?: PanelOrganization | null;
  activeWorkspace?: PanelWorkspace | null;
  currentUser?: PanelUser | null;
  organizationRole?: "owner" | "admin" | "member";
  workspaceRole?: "admin" | "member";
  children: React.ReactNode;
};

function Providers({
  organization = testOrganization,
  activeWorkspace = testWorkspace,
  currentUser = null,
  organizationRole = "owner",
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
                activeOrganization: organization,
                activeWorkspace,
                switchToWorkspace: vi.fn(),
              }}
            >
              <PermissionsContext.Provider
                value={createPermissionsContextValue({
                  organizationRole,
                  workspaceRole,
                })}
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

describe("OrganizationMembersList", () => {
  beforeEach(() => {
    vi.mocked(getWorkspaceMembers).mockResolvedValue({ members: [] });
    vi.mocked(addWorkspaceMember).mockResolvedValue({
      member: workspaceMemberEntry.member,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders nothing without an active organization", () => {
    const { container } = render(
      <Providers organization={null}>
        <OrganizationMembersList />
      </Providers>,
    );

    expect(container).toBeEmptyDOMElement();
    expect(getOrganizationMembers).not.toHaveBeenCalled();
  });

  it("renders full member cards with user, role, and joined date", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    const { container } = render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    expect(screen.getByText("ali@example.com")).toBeInTheDocument();
    expect(
      screen.getByText(sharedFa.organization.roles.owner),
    ).toBeInTheDocument();

    const cards = container.querySelectorAll("[role='listitem']");
    expect(cards).toHaveLength(1);

    expect(
      screen.getByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    ).toBeInTheDocument();
  });

  it("renders limited member cards without a menu", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [limitedMember],
    });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    expect(screen.getByText("sara@example.com")).toBeInTheDocument();
    expect(
      screen.queryByText(sharedFa.organization.roles.owner),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    ).not.toBeInTheDocument();
  });

  it("filters members by name or email through the search input", async () => {
    const secondMember: GetOrganizationMembersResponse["members"][number] = {
      ...fullMember,
      member: {
        ...fullMember.member,
        id: "member-2",
        userId: "user-2",
      },
      user: {
        ...testUser,
        id: "user-2",
        firstName: "سارا",
        lastName: "محمدی",
        email: "sara@example.com",
      },
    };
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember, secondMember],
    });

    const { container } = render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(2);

    const searchInput = screen.getByLabelText(
      sharedFa.organization.members.search.placeholder,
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
      screen.getByText(sharedFa.organization.members.search.notFound),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(0);
  });

  it("filters members by role through the role combobox", async () => {
    const adminMember: GetOrganizationMembersResponse["members"][number] = {
      ...fullMember,
      member: {
        ...fullMember.member,
        id: "member-2",
        userId: "user-2",
        role: "admin",
      },
      user: {
        ...testUser,
        id: "user-2",
        firstName: "سارا",
        lastName: "محمدی",
        email: "sara@example.com",
      },
    };
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember, adminMember],
    });

    const { container } = render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(2);

    act(() => {
      fireEvent.mouseDown(
        screen.getByRole("combobox", {
          name: sharedFa.organization.members.roleFilter.label,
        }),
      );
    });

    fireEvent.click(
      await screen.findByRole("option", {
        name: sharedFa.organization.roles.admin,
      }),
    );

    expect(screen.getByText("سارا محمدی")).toBeInTheDocument();
    expect(screen.queryByText("علی رضایی")).not.toBeInTheDocument();
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(1);

    act(() => {
      fireEvent.mouseDown(
        screen.getByRole("combobox", {
          name: sharedFa.organization.members.roleFilter.label,
        }),
      );
    });

    fireEvent.click(
      await screen.findByRole("option", {
        name: sharedFa.organization.members.roleFilter.all,
      }),
    );

    expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(2);
  });

  it("removes the member through the menu delete item", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });
    vi.mocked(removeOrganizationMember).mockResolvedValue({
      member: fullMember.member,
    });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: sharedFa.organization.members.menu.label,
        }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    const deleteItem = await screen.findByText(
      sharedFa.organization.members.menu.delete,
    );
    fireEvent.click(deleteItem);

    await waitFor(() => {
      expect(
        screen.getByText(
          sharedFa.organization.members.removeConfirm.description,
        ),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.organization.members.removeConfirm.confirm,
      }),
    );

    await waitFor(() => {
      expect(removeOrganizationMember).toHaveBeenCalledWith(
        "org-1",
        "member-1",
      );
    });
  });

  it("does not remove the member when the confirmation is canceled", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: sharedFa.organization.members.menu.label,
        }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    const deleteItem = await screen.findByText(
      sharedFa.organization.members.menu.delete,
    );
    fireEvent.click(deleteItem);

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.organization.members.removeConfirm.cancel,
      }),
    );

    await waitFor(() => {
      expect(
        screen.queryByText(
          sharedFa.organization.members.removeConfirm.description,
        ),
      ).not.toBeInTheDocument();
    });

    expect(removeOrganizationMember).not.toHaveBeenCalled();
  });

  it("changes the member role through the menu role submenu", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });
    vi.mocked(updateOrganizationMemberRole).mockResolvedValue({
      member: fullMember.member,
    });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: sharedFa.organization.members.menu.label,
        }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    const changeRoleTrigger = await screen.findByText(
      sharedFa.organization.members.menu.changeRole,
    );
    fireEvent.click(changeRoleTrigger);

    const adminRole = await screen.findByText(
      sharedFa.organization.roles.admin,
    );
    fireEvent.click(adminRole);

    await waitFor(() => {
      expect(updateOrganizationMemberRole).toHaveBeenCalledWith(
        "org-1",
        "member-1",
        { role: "admin" },
      );
    });
  });

  it("highlights the signed-in user's card", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    const { container } = render(
      <Providers currentUser={testUser}>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    const ownCard = container.querySelector("[data-own]");
    expect(ownCard).not.toBeNull();
  });

  it("highlights the signed-in user's card in the limited view by email", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [limitedMember],
    });

    const { container } = render(
      <Providers
        currentUser={{ ...testUser, id: "someone-else", email: "sara@example.com" }}
      >
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    const ownCard = container.querySelector("[data-own]");
    expect(ownCard).not.toBeNull();
  });

  it("renders the empty state when there are no members", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({ members: [] });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.organization.members.empty),
      ).toBeInTheDocument();
    });
  });

  it("renders the not-found message when the organization is missing", async () => {
    vi.mocked(getOrganizationMembers).mockRejectedValue(
      Object.assign(new Error("boom"), {
        isAxiosError: true,
        response: { status: 404 },
      }),
    );

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.organization.members.errors.notFound),
      ).toBeInTheDocument();
    });
  });

  it("renders the generic error message when the request fails", async () => {
    vi.mocked(getOrganizationMembers).mockRejectedValue(new Error("boom"));

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.organization.members.errors.generic),
      ).toBeInTheDocument();
    });
  });

  it("adds a full member to the active workspace from the card menu", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: sharedFa.organization.members.workspace.addToWorkspace,
      }),
    );

    await waitFor(() => {
      expect(addWorkspaceMember).toHaveBeenCalledWith("ws-1", {
        userId: "user-1",
      });
    });
  });

  it("shows the disabled workspace-member item for members already in the active workspace", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });
    vi.mocked(getWorkspaceMembers).mockResolvedValue({
      members: [workspaceMemberEntry],
    });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    const memberItem = await screen.findByRole("menuitem", {
      name: sharedFa.organization.members.workspace.isMember,
    });

    expect(memberItem).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.queryByRole("menuitem", {
        name: sharedFa.organization.members.workspace.addToWorkspace,
      }),
    ).not.toBeInTheDocument();
  });

  it("does not render the workspace item when the active workspace members are unknown", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });
    vi.mocked(getWorkspaceMembers).mockRejectedValue(new Error("boom"));

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("menuitem", {
          name: sharedFa.organization.members.menu.delete,
        }),
      ).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("menuitem", {
        name: sharedFa.organization.members.workspace.addToWorkspace,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", {
        name: sharedFa.organization.members.workspace.isMember,
      }),
    ).not.toBeInTheDocument();
  });

  it("hides the invite and create-user actions without the organization permissions", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    render(
      <Providers organizationRole="member">
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("button", {
        name: sharedFa.organization.members.invite.button,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: sharedFa.organization.members.create.button,
      }),
    ).not.toBeInTheDocument();
  });

  it("hides the member menu without any member-management permission", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    render(
      <Providers organizationRole="member" workspaceRole="member">
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    ).not.toBeInTheDocument();
  });

  it("hides the add-to-workspace item without workspace:member:add", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    render(
      <Providers workspaceRole="member">
        <OrganizationMembersList />
      </Providers>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("menuitem", {
          name: sharedFa.organization.members.menu.delete,
        }),
      ).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("menuitem", {
        name: sharedFa.organization.members.workspace.addToWorkspace,
      }),
    ).not.toBeInTheDocument();
  });

  it("selects and deselects a member card when the card is clicked", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    const { container } = render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    const card = screen
      .getByText("علی رضایی")
      .closest("[role='listitem']") as HTMLElement;
    expect(card).not.toHaveAttribute("data-state");
    expect(card).not.toHaveAttribute("data-selected");

    fireEvent.click(card);
    expect(card).toHaveAttribute("data-state", "selected");
    expect(card).toHaveAttribute("data-selected");

    // Clicking again toggles the selection back off.
    fireEvent.click(card);
    expect(card).not.toHaveAttribute("data-state");
    expect(card).not.toHaveAttribute("data-selected");
    expect(container.querySelectorAll("[role='listitem']")).toHaveLength(1);
  });

  it("keeps other cards' selections independent", async () => {
    const secondMember: GetOrganizationMembersResponse["members"][number] = {
      ...fullMember,
      member: {
        ...fullMember.member,
        id: "member-2",
        userId: "user-2",
      },
      user: {
        ...testUser,
        id: "user-2",
        firstName: "سارا",
        lastName: "محمدی",
        email: "sara@example.com",
      },
    };
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember, secondMember],
    });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    const firstCard = screen
      .getByText("علی رضایی")
      .closest("[role='listitem']") as HTMLElement;
    const secondCard = screen
      .getByText("سارا محمدی")
      .closest("[role='listitem']") as HTMLElement;

    fireEvent.click(firstCard);
    fireEvent.click(secondCard);

    expect(firstCard).toHaveAttribute("data-state", "selected");
    expect(firstCard).toHaveAttribute("data-selected");
    expect(secondCard).toHaveAttribute("data-state", "selected");
    expect(secondCard).toHaveAttribute("data-selected");

    fireEvent.click(firstCard);

    expect(firstCard).not.toHaveAttribute("data-state");
    expect(firstCard).not.toHaveAttribute("data-selected");
    expect(secondCard).toHaveAttribute("data-state", "selected");
    expect(secondCard).toHaveAttribute("data-selected");
  });

  it("does not toggle selection when the member menu opens", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({
      members: [fullMember],
    });

    render(
      <Providers>
        <OrganizationMembersList />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    });

    const card = screen
      .getByText("علی رضایی")
      .closest("[role='listitem']") as HTMLElement;

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    expect(card).not.toHaveAttribute("data-state");
    expect(card).not.toHaveAttribute("data-selected");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
