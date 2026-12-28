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
import { PermissionsContext } from "@/app/[lang]/(panel)/services/permissions-context";
import { ActiveWorkspaceContext } from "@/app/[lang]/(panel)/services/active-workspace-context";
import type { ActiveWorkspaceContextValue } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { createPermissionsContextValue } from "@/test/permissions";

const navigation = vi.hoisted(() => ({
  search: "",
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/fa/mehr/central/workspaces",
  useRouter: () => ({ replace: navigation.replace, push: navigation.push }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

vi.mock("../../services/workspace-service", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("../../services/workspace-service")
  >();

  return {
    ...actual,
    getWorkspace: vi.fn(),
    updateWorkspace: vi.fn(),
    leaveWorkspace: vi.fn(),
  };
});

import { getWorkspace } from "../../services/workspace-service";
import type { PanelWorkspace } from "../../services/workspace-service";
import type { PanelOrganization } from "@/app/[lang]/(panel)/organizations/services/organization-service";
import { WorkspaceContext } from "../../services/workspace-context";
import { WorkspaceList } from "../WorkspaceList";

const testWorkspaceA: PanelWorkspace = {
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

const testWorkspaceB: PanelWorkspace = {
  id: "workspace-2",
  organizationId: "org-1",
  name: "شعبه شمال",
  slug: "north",
  description: "فضای کاری شعبه شمال",
  createdBy: null,
  createdAt: "2026-02-10T00:00:00.000Z",
  updatedAt: "2026-02-10T00:00:00.000Z",
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const testOrganization: PanelOrganization = {
  id: "org-1",
  name: "رستوران مهر",
  slug: "mehr",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testWorkspaces = [
  {
    workspace: testWorkspaceA,
    organization: testOrganization,
    member: {
      id: "member-1",
      organizationId: "org-1",
      userId: "user-1",
      role: "owner" as const,
      joinedAt: "2026-01-01T00:00:00.000Z",
      addedBy: null,
    },
  },
  {
    workspace: testWorkspaceB,
    organization: testOrganization,
    member: {
      id: "member-1",
      organizationId: "org-1",
      userId: "user-1",
      role: "owner" as const,
      joinedAt: "2026-01-01T00:00:00.000Z",
      addedBy: null,
    },
  },
];

const testOrganizationB: PanelOrganization = {
  id: "org-2",
  name: "کافه دُن",
  slug: "done",
  logo: null,
  description: null,
  createdAt: "2026-03-01T00:00:00.000Z",
  updatedAt: "2026-03-01T00:00:00.000Z",
};

const testWorkspaceC: PanelWorkspace = {
  id: "workspace-3",
  organizationId: "org-2",
  name: "کافه مرکزی",
  slug: "cafe-central",
  description: null,
  createdBy: null,
  createdAt: "2026-03-05T00:00:00.000Z",
  updatedAt: "2026-03-05T00:00:00.000Z",
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const testWorkspacesMultiOrg = [
  ...testWorkspaces,
  {
    workspace: testWorkspaceC,
    organization: testOrganizationB,
    member: {
      id: "member-2",
      organizationId: "org-2",
      userId: "user-1",
      role: "owner" as const,
      joinedAt: "2026-03-05T00:00:00.000Z",
      addedBy: null,
    },
  },
];

const workspaceDetail = {
  workspace: testWorkspaceA,
  organization: testOrganization,
  membership: {
    id: "member-1",
    organizationId: "org-1",
    userId: "user-1",
    role: "owner" as const,
    joinedAt: "2026-01-01T00:00:00.000Z",
    addedBy: null,
  },
  workspaceMembership: {
    id: "workspace-member-1",
    workspaceId: "workspace-1",
    organizationMemberId: "member-1",
    organizationId: "org-1",
    role: "admin" as const,
    joinedAt: "2026-01-01T00:00:00.000Z",
    addedBy: null,
  },
};

type ProvidersProps = {
  workspaces?: typeof testWorkspaces | null;
  switchToWorkspace?: ActiveWorkspaceContextValue["switchToWorkspace"];
  children: React.ReactNode;
};

function Providers({
  workspaces = testWorkspaces,
  switchToWorkspace = vi.fn(),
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
          <PermissionsContext.Provider value={createPermissionsContextValue()}>
            <ActiveWorkspaceContext.Provider
              value={{
                activeOrganization: testOrganization,
                activeWorkspace: testWorkspaceA,
                switchToWorkspace,
              }}
            >
              <WorkspaceContext.Provider
                value={{
                  workspaces,
                  isLoading: workspaces === null,
                  isFetching: false,
                  isError: false,
                  isSuccess: workspaces !== null,
                }}
              >
                {children}
              </WorkspaceContext.Provider>
            </ActiveWorkspaceContext.Provider>
          </PermissionsContext.Provider>
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

describe("WorkspaceList", () => {
  beforeEach(() => {
    vi.mocked(getWorkspace).mockResolvedValue(workspaceDetail);
    navigation.search = "";
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows a spinner while the workspaces are not loaded", () => {
    render(
      <Providers workspaces={null}>
        <WorkspaceList />
      </Providers>,
    );

    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders an empty state when the user holds no workspaces", () => {
    render(
      <Providers workspaces={[]}>
        <WorkspaceList />
      </Providers>,
    );

    expect(screen.getByText(sharedFa.workspace.list.empty)).toBeInTheDocument();
  });

  it("renders a table row for every workspace with its name, organization, slug, and creation date", () => {
    const { container } = render(
      <Providers>
        <WorkspaceList />
      </Providers>,
    );

    const headers = screen.getAllByRole("columnheader");
    expect(headers).toHaveLength(5);
    expect(headers[0]).toHaveTextContent(
      sharedFa.workspace.list.columns.name,
    );
    expect(headers[1]).toHaveTextContent(
      sharedFa.workspace.list.columns.organization,
    );
    expect(headers[2]).toHaveTextContent(sharedFa.workspace.list.columns.slug);
    expect(headers[3]).toHaveTextContent(
      sharedFa.workspace.list.columns.createdAt,
    );
    expect(headers[4]).toHaveTextContent(
      sharedFa.workspace.list.columns.actions,
    );

    const cells = screen.getAllByRole("cell");
    expect(cells).toHaveLength(10);
    expect(cells[0]).toHaveTextContent("شعبه مرکزی");
    expect(cells[1]).toHaveTextContent("رستوران مهر");
    expect(cells[2]).toHaveTextContent("central");
    expect(cells[3]).toHaveTextContent("دی");
    expect(
      within(cells[4]).getByRole("button", {
        name: sharedFa.workspace.list.edit,
      }),
    ).toBeInTheDocument();
    expect(cells[5]).toHaveTextContent("شعبه شمال");
    expect(cells[7]).toHaveTextContent("north");

    expect(getWorkspace).not.toHaveBeenCalled();
    expect(container).not.toBeEmptyDOMElement();
  });

  it("filters workspaces by organization through the organization combobox", async () => {
    render(
      <Providers workspaces={testWorkspacesMultiOrg}>
        <WorkspaceList />
      </Providers>,
    );

    expect(screen.getAllByRole("row")).toHaveLength(4); // 3 data rows + 1 header row

    const filter = screen.getByRole("combobox", {
      name: sharedFa.workspace.list.organizationFilter.label,
    });

    act(() => {
      fireEvent.mouseDown(filter);
    });

    fireEvent.click(
      await screen.findByRole("option", { name: testOrganizationB.name }),
    );

    expect(screen.getByText("کافه مرکزی")).toBeInTheDocument();
    expect(screen.queryByText("شعبه مرکزی")).not.toBeInTheDocument();
    expect(screen.queryByText("شعبه شمال")).not.toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(2);

    act(() => {
      fireEvent.mouseDown(
        screen.getByRole("combobox", {
          name: sharedFa.workspace.list.organizationFilter.label,
        }),
      );
    });

    fireEvent.click(
      await screen.findByRole("option", {
        name: sharedFa.workspace.list.organizationFilter.all,
      }),
    );

    expect(screen.getByText("شعبه مرکزی")).toBeInTheDocument();
    expect(screen.getByText("کافه مرکزی")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(4);
  });

  it("pre-filters the table to the organization passed in the ?organization query", () => {
    navigation.search = "organization=org-2";

    render(
      <Providers workspaces={testWorkspacesMultiOrg}>
        <WorkspaceList />
      </Providers>,
    );

    expect(screen.getByText("کافه مرکزی")).toBeInTheDocument();
    expect(screen.queryByText("شعبه مرکزی")).not.toBeInTheDocument();
    expect(screen.queryByText("شعبه شمال")).not.toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });

  it("keeps the ?organization query in sync when the filter changes", async () => {
    render(
      <Providers workspaces={testWorkspacesMultiOrg}>
        <WorkspaceList />
      </Providers>,
    );

    const filter = screen.getByRole("combobox", {
      name: sharedFa.workspace.list.organizationFilter.label,
    });

    act(() => {
      fireEvent.mouseDown(filter);
    });

    fireEvent.click(
      await screen.findByRole("option", { name: testOrganizationB.name }),
    );

    expect(navigation.replace).toHaveBeenCalledWith(
      "/fa/mehr/central/workspaces?organization=org-2",
      { scroll: false },
    );

    act(() => {
      fireEvent.mouseDown(
        screen.getByRole("combobox", {
          name: sharedFa.workspace.list.organizationFilter.label,
        }),
      );
    });

    fireEvent.click(
      await screen.findByRole("option", {
        name: sharedFa.workspace.list.organizationFilter.all,
      }),
    );

    expect(navigation.replace).toHaveBeenLastCalledWith(
      "/fa/mehr/central/workspaces",
      { scroll: false },
    );
  });

  it("navigates to the workspace members page filtered by the workspace when the view-members action is clicked", () => {
    render(
      <Providers>
        <WorkspaceList />
      </Providers>,
    );

    const viewMembersButtons = screen.getAllByRole("button", {
      name: sharedFa.workspace.list.viewMembers,
    });
    expect(viewMembersButtons).toHaveLength(2);

    fireEvent.click(viewMembersButtons[0]);

    expect(navigation.push).toHaveBeenCalledWith(
      "/fa/mehr/central/workspace-members?workspace=workspace-1",
    );
  });

  it("opens the edit dialog with the workspace form when the edit action is clicked", async () => {
    render(
      <Providers>
        <WorkspaceList />
      </Providers>,
    );

    const editButtons = screen.getAllByRole("button", {
      name: sharedFa.workspace.list.edit,
    });
    expect(editButtons).toHaveLength(2);

    fireEvent.click(editButtons[0]);

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(getWorkspace).toHaveBeenCalledWith("workspace-1");
    });

    const nameInput = await screen.findByLabelText(
      sharedFa.workspace.fields.name.label,
    );
    expect(nameInput).toHaveValue("شعبه مرکزی");
    expect(nameInput).toBeEnabled();
  });

  it("switches to a workspace through the set-active action of a non-active row", () => {
    const switchToWorkspace = vi.fn();

    render(
      <Providers switchToWorkspace={switchToWorkspace}>
        <WorkspaceList />
      </Providers>,
    );

    // `testWorkspaceA` is the active workspace, so only the other row
    // offers a clickable set-active action.
    const setActiveButtons = screen.getAllByRole("button", {
      name: sharedFa.workspace.list.setActive,
    });
    expect(setActiveButtons).toHaveLength(1);

    fireEvent.click(setActiveButtons[0]);

    expect(switchToWorkspace).toHaveBeenCalledWith(
      testWorkspaceB.organizationId,
      testWorkspaceB.id,
    );
  });

  it("renders the set-active action of the active workspace disabled", () => {
    render(
      <Providers>
        <WorkspaceList />
      </Providers>,
    );

    const activeButtons = screen.getAllByRole("button", {
      name: sharedFa.workspace.list.active,
    });
    expect(activeButtons).toHaveLength(1);
    expect(activeButtons[0]).toBeDisabled();
  });
});
