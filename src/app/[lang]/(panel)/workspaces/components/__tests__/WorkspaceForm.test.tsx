import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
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
import { LocaleProvider } from "@/internalization/LocaleProvider";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

import { ActiveWorkspaceContext } from "@/app/[lang]/(panel)/services/active-workspace-context";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";
import {
  WorkspaceContext,
  type WorkspaceContextValue,
} from "../../services/workspace-context";
import type { PanelOrganization } from "@/app/[lang]/(panel)/organizations/services/organization-service";

import type { PanelWorkspace } from "../../services/workspace-service";

vi.mock("../../services/workspace-service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../services/workspace-service")>();

  return {
    ...actual,
    getWorkspace: vi.fn(),
    updateWorkspace: vi.fn(),
    createWorkspace: vi.fn(),
    leaveWorkspace: vi.fn(),
  };
});

import {
  WORKSPACES_PATH,
  createWorkspace,
  getWorkspace,
  leaveWorkspace,
  updateWorkspace,
} from "../../services/workspace-service";
import type { GetWorkspacesResponse } from "../../services/workspace-service";
import { WorkspaceForm } from "../WorkspaceForm";

vi.mocked(getWorkspace).mockResolvedValue({
  workspace: null,
  organization: null,
  membership: null,
  workspaceMembership: null,
});
vi.mocked(updateWorkspace).mockResolvedValue({ workspace: null });
vi.mocked(createWorkspace).mockResolvedValue({ workspace: null });
vi.mocked(leaveWorkspace).mockResolvedValue({
  member: {
    id: "workspace-member-1",
    workspaceId: "workspace-1",
    organizationMemberId: "member-1",
    organizationId: "org-1",
    role: "admin",
    joinedAt: "2026-01-01T00:00:00.000Z",
    addedBy: null,
  },
});

const testWorkspace: PanelWorkspace = {
  id: "workspace-1",
  organizationId: "org-1",
  name: "شعبه مرکزی",
  slug: "central",
  description: "فضای کاری شعبه مرکزی",
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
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

const testMembership = {
  id: "member-1",
  organizationId: "org-1",
  userId: "user-1",
  role: "owner" as const,
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: null,
};

const testWorkspaceMembership = {
  id: "workspace-member-1",
  workspaceId: "workspace-1",
  organizationMemberId: "member-1",
  organizationId: "org-1",
  role: "admin" as const,
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: null,
};

const dictionary = sharedFa.workspace;
const switchToWorkspace = vi.fn();

type ProvidersProps = {
  organizationMemberRole?: "owner" | "admin" | "member";
  workspaceRole?: "admin" | "member";
  /** Optional seed for the workspaces list query cache. */
  workspacesList?: GetWorkspacesResponse;
  children: React.ReactNode;
};

function Providers({
  organizationMemberRole = "owner",
  workspaceRole = "admin",
  workspacesList,
  children,
}: ProvidersProps) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  if (workspacesList) {
    queryClient.setQueryData([WORKSPACES_PATH], workspacesList);
  }

  const workspaceContextValue: WorkspaceContextValue = {
    workspaces: [
      {
        workspace: testWorkspace,
        organization: testOrganization,
        member: { ...testMembership, role: organizationMemberRole },
      },
    ],
    isLoading: false,
    isFetching: false,
    isError: false,
    isSuccess: true,
  };

  return (
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DictionaryProvider
      activity={activityFa}
          meta={metaFa}
          shared={sharedFa}
          settings={settingsFa}
          shortcuts={shortcutsFa}
        >
          <ActiveWorkspaceContext.Provider
            value={{
              activeOrganization: testOrganization,
              activeWorkspace: testWorkspace,
              switchToWorkspace,
            }}
          >
            <WorkspaceContext.Provider value={workspaceContextValue}>
              <PermissionsContext.Provider
                value={createPermissionsContextValue({
                  organizationRole: organizationMemberRole,
                  workspaceRole,
                })}
              >
                {children}
              </PermissionsContext.Provider>
            </WorkspaceContext.Provider>
          </ActiveWorkspaceContext.Provider>
        </DictionaryProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );
}

function setupProviders(
  membershipRole: "owner" | "admin" | "member",
  workspaceMembershipRole: "admin" | "member" | null,
) {
  vi.mocked(getWorkspace).mockResolvedValue({
    workspace: testWorkspace,
    organization: testOrganization,
    membership: { ...testMembership, role: membershipRole },
    workspaceMembership:
      workspaceMembershipRole === null
        ? null
        : { ...testWorkspaceMembership, role: workspaceMembershipRole },
  });
}

function getInput(
  container: HTMLElement,
  name: string,
  tag = "input",
): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(
    `${tag}[name="${name}"]`
  );

  if (!input) {
    throw new Error(`${tag} ${name} not found`);
  }

  return input;
}

describe("WorkspaceForm", () => {
  afterEach(() => {
    cleanup();
    switchToWorkspace.mockClear();
    vi.mocked(leaveWorkspace).mockClear();
  });

  describe("update mode", () => {
    it("renders the workspace fields prefilled with the active workspace", async () => {
      setupProviders("owner", "admin");

      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      expect(getInput(container, "description", "textarea")).toHaveValue(
        testWorkspace.description
      );
      expect(
        screen.getByLabelText(dictionary.fields.currency.label)
      ).toHaveValue(`EUR — یورو`);

      const slugInput = screen.getByLabelText(dictionary.fields.slug.label);

      expect(slugInput).toHaveValue(testWorkspace.slug);
      expect(slugInput).toBeDisabled();

      const roleInput = screen.getByLabelText(dictionary.fields.role.label);

      expect(roleInput).toHaveValue(dictionary.roles.admin);
      expect(roleInput).toBeDisabled();
    });

    it("shows the organization owner as an implicit admin without a workspace membership", async () => {
      setupProviders("owner", null);

      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      const roleInput = screen.getByLabelText(dictionary.fields.role.label);

      expect(roleInput).toHaveValue(dictionary.roles.admin);
      expect(roleInput).toBeDisabled();

      expect(getInput(container, "name")).toBeEnabled();
      expect(getInput(container, "description", "textarea")).toBeEnabled();
    });

    it("keeps the save button disabled until the details are changed", async () => {
      setupProviders("owner", "admin");

      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      const saveButton = screen.getByRole("button", { name: dictionary.submit });

      expect(saveButton).toBeDisabled();

      fireEvent.change(getInput(container, "name"), {
        target: { value: "شعبه شمال" },
      });

      expect(saveButton).toBeEnabled();

      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(updateWorkspace).toHaveBeenCalledWith("workspace-1", {
          name: "شعبه شمال",
          description: testWorkspace.description,
          currency: testWorkspace.currency,
        });
      });
    });

    it("sends a cleared description as null", async () => {
      setupProviders("owner", "admin");

      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      fireEvent.change(getInput(container, "description", "textarea"), {
        target: { value: "" },
      });
      fireEvent.click(screen.getByRole("button", { name: dictionary.submit }));

      await waitFor(() => {
        expect(updateWorkspace).toHaveBeenCalledWith("workspace-1", {
          name: testWorkspace.name,
          description: null,
          currency: testWorkspace.currency,
        });
      });
    });

    it("does not call the update action when the name is missing", async () => {
      setupProviders("owner", "admin");

      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      fireEvent.change(getInput(container, "name"), {
        target: { value: "" },
      });

      fireEvent.click(screen.getByRole("button", { name: dictionary.submit }));

      await waitFor(() => {
        expect(
          screen.getByText(dictionary.messages.nameRequired)
        ).toBeInTheDocument();
      });
      expect(updateWorkspace).not.toHaveBeenCalled();
    });

    it("disables editing for workspace members", async () => {
      setupProviders("member", "member");

      const { container } = render(
        <Providers workspaceRole="member">
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      expect(getInput(container, "name")).toBeDisabled();
      expect(getInput(container, "description", "textarea")).toBeDisabled();

      const saveButton = screen.getByRole("button", { name: dictionary.submit });

      expect(saveButton).toBeDisabled();

      const roleInput = screen.getByLabelText(dictionary.fields.role.label);

      expect(roleInput).toHaveValue(dictionary.roles.member);
      expect(roleInput).toBeDisabled();
      expect(screen.getByText(dictionary.memberHint)).toBeInTheDocument();
    });

    it("allows editing for workspace admins without an organization owner role", async () => {
      setupProviders("admin", "admin");

      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      expect(getInput(container, "name")).toBeEnabled();
      expect(getInput(container, "description", "textarea")).toBeEnabled();

      fireEvent.change(getInput(container, "name"), {
        target: { value: "شعبه شمال" },
      });

      expect(
        screen.getByRole("button", { name: dictionary.submit })
      ).toBeEnabled();
    });
  });

  describe("leave", () => {
    const leaveDictionary = dictionary.leave;

    function renderLeaveForm(workspaceMembershipRole: "admin" | "member" | null) {
      setupProviders("owner", workspaceMembershipRole);

      return render(
        <Providers>
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );
    }

    it("shows the leave button only with an explicit workspace membership", async () => {
      const { container } = renderLeaveForm("admin");

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      expect(
        screen.getByRole("button", { name: leaveDictionary.button })
      ).toBeInTheDocument();
    });

    it("hides the leave button for the organization owner without a workspace membership", async () => {
      const { container } = renderLeaveForm(null);

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      expect(
        screen.queryByRole("button", { name: leaveDictionary.button })
      ).not.toBeInTheDocument();
    });

    it("hides the leave button in create mode", async () => {
      render(
        <Providers>
          <WorkspaceForm workspaceId={null} />
        </Providers>
      );

      expect(
        screen.queryByRole("button", { name: leaveDictionary.button })
      ).not.toBeInTheDocument();
    });

    it("leaves the workspace through the confirm dialog and switches to another workspace", async () => {
      setupProviders("owner", "admin");

      const remainingWorkspace: PanelWorkspace = {
        ...testWorkspace,
        id: "workspace-2",
        name: "شعبه شمال",
        slug: "north",
      };

      const { container } = render(
        <Providers
          workspacesList={{
            workspaces: [
              {
                workspace: remainingWorkspace,
                organization: testOrganization,
                member: testMembership,
              },
            ],
          }}
        >
          <WorkspaceForm workspaceId="workspace-1" />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue(testWorkspace.name);
      });

      fireEvent.click(
        screen.getByRole("button", { name: leaveDictionary.button })
      );

      expect(
        await screen.findByText(leaveDictionary.confirm.description)
      ).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole("button", { name: leaveDictionary.confirm.confirm })
      );

      await waitFor(() => {
        expect(leaveWorkspace).toHaveBeenCalledWith("workspace-1");
      });
      await waitFor(() => {
        expect(switchToWorkspace).toHaveBeenCalledWith(
          "org-1",
          "workspace-2",
          {
            organization: testOrganization,
            workspace: remainingWorkspace,
          }
        );
      });
    });
  });

  describe("create mode", () => {
    it("renders the name, description and currency fields for creation", async () => {
      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId={null} />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue("");
      });

      expect(getInput(container, "description", "textarea")).toHaveValue("");
      expect(
        screen.getByLabelText(dictionary.fields.currency.label)
      ).toHaveValue("");
      expect(
        screen.getByText(dictionary.fields.currency.hint)
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: dictionary.createTitle })
      ).toBeInTheDocument();
      expect(
        screen.queryByLabelText(dictionary.fields.slug.label)
      ).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText(dictionary.fields.role.label)
      ).not.toBeInTheDocument();

      expect(
        screen.getByRole("button", { name: dictionary.createSubmit })
      ).toBeEnabled();
    });

    it("creates the workspace in the active organization and switches to it", async () => {
      const createdWorkspace: PanelWorkspace = {
        ...testWorkspace,
        id: "workspace-2",
        name: "شعبه شمال",
        slug: "north",
      };
      vi.mocked(createWorkspace).mockResolvedValue({
        workspace: createdWorkspace,
      });

      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId={null} />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue("");
      });

      fireEvent.change(getInput(container, "name"), {
        target: { value: "شعبه شمال" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: dictionary.createSubmit })
      );

      await waitFor(() => {
        expect(createWorkspace).toHaveBeenCalledWith({
          organizationId: "org-1",
          name: "شعبه شمال",
          description: null,
        });
      });

      await waitFor(() => {
        expect(switchToWorkspace).toHaveBeenCalledWith("org-1", "workspace-2", {
          organization: testOrganization,
          workspace: createdWorkspace,
        });
      });
    });

    it("sends the picked currency when creating the workspace", async () => {
      const createdWorkspace: PanelWorkspace = {
        ...testWorkspace,
        id: "workspace-2",
        name: "شعبه شمال",
        slug: "north",
      };
      vi.mocked(createWorkspace).mockResolvedValue({
        workspace: createdWorkspace,
      });

      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId={null} />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue("");
      });

      fireEvent.change(getInput(container, "name"), {
        target: { value: "شعبه شمال" },
      });

      // Open the currency combobox, filter it and pick the EUR option ("EUR — یورو").
      fireEvent.mouseDown(
        screen.getByLabelText(dictionary.fields.currency.label)
      );
      fireEvent.change(
        screen.getByLabelText(dictionary.fields.currency.label),
        { target: { value: "EUR" } }
      );
      const euroOption = await screen.findByRole("option", {
        name: "EUR — یورو",
      });
      fireEvent.click(euroOption);

      fireEvent.click(
        screen.getByRole("button", { name: dictionary.createSubmit })
      );

      await waitFor(() => {
        expect(createWorkspace).toHaveBeenCalledWith({
          organizationId: "org-1",
          name: "شعبه شمال",
          description: null,
          currency: "EUR",
        });
      });
    });

    it("does not create when the name is missing", async () => {
      const { container } = render(
        <Providers>
          <WorkspaceForm workspaceId={null} />
        </Providers>
      );

      await waitFor(() => {
        expect(getInput(container, "name")).toHaveValue("");
      });

      fireEvent.click(
        screen.getByRole("button", { name: dictionary.createSubmit })
      );

      await waitFor(() => {
        expect(
          screen.getByText(dictionary.messages.nameRequired)
        ).toBeInTheDocument();
      });
      expect(createWorkspace).not.toHaveBeenCalled();
    });

    it("renders nothing for plain organization members", () => {
      const { container } = render(
        <Providers organizationMemberRole="member">
          <WorkspaceForm workspaceId={null} />
        </Providers>
      );

      expect(container).toBeEmptyDOMElement();
    });

    it("renders nothing without an active organization", () => {
      const { container } = render(
        <QueryClientProvider client={new QueryClient()}>
          <LocaleProvider locale="fa">
            <DictionaryProvider
      activity={activityFa}
              meta={metaFa}
              shared={sharedFa}
              settings={settingsFa}
              shortcuts={shortcutsFa}
            >
              <ActiveWorkspaceContext.Provider
                value={{
                  activeOrganization: null,
                  activeWorkspace: null,
                  switchToWorkspace,
                }}
              >
                <WorkspaceContext.Provider
                  value={{
                    workspaces: null,
                    isLoading: false,
                    isFetching: false,
                    isError: false,
                    isSuccess: true,
                  }}
                >
                  <PermissionsContext.Provider
                    value={createPermissionsContextValue()}
                  >
                    <WorkspaceForm workspaceId={null} />
                  </PermissionsContext.Provider>
                </WorkspaceContext.Provider>
              </ActiveWorkspaceContext.Provider>
            </DictionaryProvider>
          </LocaleProvider>
        </QueryClientProvider>
      );

      expect(container).toBeEmptyDOMElement();
    });
  });
});
