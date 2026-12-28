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
import { UserContext } from "@/app/[lang]/(panel)/services/user-context";
import type { PanelUser } from "@/app/[lang]/(panel)/user/services/user-service";
import type {
  GetOrganizationMembersResponse,
  PanelOrganization,
} from "../../services/organization-service";

const navigation = vi.hoisted(() => ({
  search: "",
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/fa/mehr/central/members",
  useRouter: () => ({ replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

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

import {
  getOrganizationMembers,
  removeOrganizationMember,
  updateOrganizationMemberRole,
} from "../../services/organization-service";
import { OrganizationMembersTable } from "../OrganizationMembersTable";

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

type FullOrganizationMember = Extract<
  GetOrganizationMembersResponse["members"][number],
  { member: unknown }
>;

function buildMember(entry: {
  id: string;
  organizationId: string;
  userId: string;
  user: PanelUser;
  role: "owner" | "admin" | "member";
  joinedAt: string;
}): FullOrganizationMember {
  const organization =
    entry.organizationId === testOrganizationA.id
      ? testOrganizationA
      : testOrganizationB;

  return {
    member: {
      id: entry.id,
      organizationId: entry.organizationId,
      userId: entry.userId,
      role: entry.role,
      joinedAt: entry.joinedAt,
      addedBy: null,
    },
    organization,
    user: entry.user,
    addedByUser: null,
  };
}

const orgAMembers: { members: FullOrganizationMember[] } = {
  members: [
    buildMember({
      id: "member-1",
      organizationId: testOrganizationA.id,
      userId: aliUser.id,
      user: aliUser,
      role: "owner",
      joinedAt: "2026-01-01T00:00:00.000Z",
    }),
    buildMember({
      id: "member-2",
      organizationId: testOrganizationA.id,
      userId: saraUser.id,
      user: saraUser,
      role: "admin",
      joinedAt: "2026-01-05T00:00:00.000Z",
    }),
  ],
};

const orgBMembers: { members: FullOrganizationMember[] } = {
  members: [
    buildMember({
      id: "member-3",
      organizationId: testOrganizationB.id,
      userId: aliUser.id,
      user: aliUser,
      role: "member",
      joinedAt: "2026-02-01T00:00:00.000Z",
    }),
    buildMember({
      id: "member-4",
      organizationId: testOrganizationB.id,
      userId: rezaUser.id,
      user: rezaUser,
      role: "owner",
      joinedAt: "2026-03-01T00:00:00.000Z",
    }),
  ],
};

type ProvidersProps = {
  organizations?: PanelOrganization[] | null;
  activeOrganization?: PanelOrganization | null;
  currentUser?: PanelUser | null;
  children: React.ReactNode;
};

function Providers({
  organizations = [testOrganizationA, testOrganizationB],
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
            <OrganizationContextProvider
              organizations={organizations}
            >
              <ActiveWorkspaceContext.Provider
                value={{
                  activeOrganization,
                  activeWorkspace: null,
                  switchToWorkspace: vi.fn(),
                }}
              >
                {children}
              </ActiveWorkspaceContext.Provider>
            </OrganizationContextProvider>
          </UserContext.Provider>
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

import { OrganizationContext } from "../../services/organization-context";

function OrganizationContextProvider({
  organizations,
  children,
}: {
  organizations: PanelOrganization[] | null;
  children: React.ReactNode;
}) {
  return (
    <OrganizationContext.Provider
      value={{
        organizations,
        isLoading: false,
        isFetching: false,
        isError: false,
        isSuccess: true,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

describe("OrganizationMembersTable", () => {
  beforeEach(() => {
    navigation.search = "";
    vi.mocked(getOrganizationMembers).mockImplementation((id) => {
      if (id === testOrganizationA.id) {
        return Promise.resolve(orgAMembers);
      }

      if (id === testOrganizationB.id) {
        return Promise.resolve(orgBMembers);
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

  it("fetches only the active organization's members by default", async () => {
    const { container } = render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    expect(getOrganizationMembers).toHaveBeenCalledTimes(1);
    expect(getOrganizationMembers).toHaveBeenCalledWith(testOrganizationA.id);

    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(2);
    expect(screen.queryByText("رضا کریمی")).not.toBeInTheDocument();
  });

  it("keeps the page skeleton with a linear loading bar while members load", () => {
    vi.mocked(getOrganizationMembers).mockImplementation(
      () => new Promise(() => {}),
    );

    const { container } = render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    const bar = container.querySelector('[data-slot="linear-loading"]');

    expect(bar).not.toBeNull();
    expect(bar).toHaveAttribute(
      "aria-label",
      sharedFa.organization.members.loading,
    );
    expect(container.querySelectorAll("tbody tr")).toHaveLength(5);
    expect(container.querySelector('input[type="search"]')).toHaveAttribute(
      "disabled",
    );
  });

  it("pre-selects the organization passed in the ?organization query", async () => {
    navigation.search = `organization=${testOrganizationB.id}`;

    const { container } = render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("رضا کریمی")).toBeInTheDocument();
    });

    expect(getOrganizationMembers).toHaveBeenCalledWith(testOrganizationB.id);

    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(2);
    expect(screen.queryByText("سارا احمدی")).not.toBeInTheDocument();
  });

  it("falls back to the active organization when the ?organization query is stale", async () => {
    navigation.search = "organization=org-gone";

    const { container } = render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    expect(getOrganizationMembers).toHaveBeenCalledWith(
      testOrganizationA.id,
    );
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  });

  it("requests the selected organization's members when the filter changes", async () => {
    const { container } = render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    const filter = screen.getByRole("combobox", {
      name: sharedFa.organization.members.organizationFilter.label,
    });

    act(() => {
      fireEvent.mouseDown(filter);
    });

    fireEvent.click(
      await screen.findByRole("option", { name: testOrganizationB.name }),
    );

    await waitFor(() => {
      expect(screen.getByText("رضا کریمی")).toBeInTheDocument();
    });

    expect(getOrganizationMembers).toHaveBeenCalledWith(testOrganizationB.id);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(navigation.replace).toHaveBeenCalledWith(
      `/fa/mehr/central/members?organization=${testOrganizationB.id}`,
      { scroll: false },
    );
  });

  it("renders member rows with avatar, role, and joined date", async () => {
    render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    // Avatar fallback initials for Ali (علی رضایی) and Sara (سارا احمدی).
    expect(screen.getByText("عر")).toBeInTheDocument();
    expect(screen.getByText("سا")).toBeInTheDocument();
    expect(screen.getByText("علی رضایی")).toBeInTheDocument();
    expect(
      screen.getByText(sharedFa.organization.roles.owner),
    ).toBeInTheDocument();
    // Only the active organization's members are shown.
    expect(screen.queryByText("کافه لین")).not.toBeInTheDocument();
  });

  it("filters members by name or email through the search input", async () => {
    const { container } = render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    fireEvent.change(
      screen.getByRole("searchbox", {
        name: sharedFa.organization.members.search.placeholder,
      }),
      { target: { value: "sara" } },
    );

    await waitFor(() => {
      expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
    });

    expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    expect(screen.queryByText("علی رضایی")).not.toBeInTheDocument();
  });

  it("shows row actions when the viewer owns the organization, except on their own row", async () => {
    const { container } = render(
      <Providers currentUser={aliUser}>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("سارا احمدی")).toBeInTheDocument();
    });

    const menus = await screen.findAllByRole("button", {
      name: sharedFa.organization.members.menu.label,
    });
    // Sara's row only — Ali cannot act on his own membership.
    expect(menus).toHaveLength(1);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  });

  it("shows no row actions when the viewer is not the organization's owner", async () => {
    navigation.search = `organization=${testOrganizationB.id}`;

    render(
      <Providers currentUser={aliUser}>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByText("رضا کریمی")).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    ).not.toBeInTheDocument();
  });

  it("renders the empty state when the user belongs to no organization", async () => {
    vi.mocked(getOrganizationMembers).mockClear();

    render(
      <Providers organizations={[]} activeOrganization={null}>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.organization.list.empty),
      ).toBeInTheDocument();
    });

    expect(getOrganizationMembers).not.toHaveBeenCalled();
  });

  it("renders the members-empty state when the organization has no members", async () => {
    vi.mocked(getOrganizationMembers).mockResolvedValue({ members: [] });

    render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.organization.members.empty),
      ).toBeInTheDocument();
    });
  });

  it("renders the forbidden message when the members request is rejected", async () => {
    vi.mocked(getOrganizationMembers).mockRejectedValue(
      Object.assign(new Error("boom"), {
        isAxiosError: true,
        response: { status: 401 },
      }),
    );

    render(
      <Providers>
        <OrganizationMembersTable />
      </Providers>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(sharedFa.organization.members.errors.forbidden),
      ).toBeInTheDocument();
    });
  });

  it("updates a member's role from the row menu", async () => {
    vi.mocked(updateOrganizationMemberRole).mockResolvedValue({
      member: orgAMembers.members[1].member,
    } as Awaited<ReturnType<typeof updateOrganizationMemberRole>>);

    render(
      <Providers currentUser={aliUser}>
        <OrganizationMembersTable />
      </Providers>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    fireEvent.click(
      await screen.findByText(sharedFa.organization.members.menu.changeRole),
    );

    fireEvent.click(
      await screen.findByRole("menuitemradio", {
        name: sharedFa.organization.roles.member,
      }),
    );

    await waitFor(() => {
      expect(updateOrganizationMemberRole).toHaveBeenCalledWith(
        testOrganizationA.id,
        "member-2",
        { role: "member" },
      );
    });
  });

  it("removes a member from the row menu after confirmation", async () => {
    vi.mocked(removeOrganizationMember).mockResolvedValue({
      member: orgAMembers.members[1].member,
    } as Awaited<ReturnType<typeof removeOrganizationMember>>);

    render(
      <Providers currentUser={aliUser}>
        <OrganizationMembersTable />
      </Providers>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.organization.members.menu.label,
      }),
    );

    fireEvent.click(
      await screen.findByText(sharedFa.organization.members.menu.delete),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: sharedFa.organization.members.removeConfirm.confirm,
      }),
    );

    await waitFor(() => {
      expect(removeOrganizationMember).toHaveBeenCalledWith(
        testOrganizationA.id,
        "member-2",
      );
    });
  });
});
