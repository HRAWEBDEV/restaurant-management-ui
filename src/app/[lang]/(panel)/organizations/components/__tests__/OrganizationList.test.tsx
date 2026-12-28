import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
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
import { createPermissionsContextValue } from "@/test/permissions";

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/fa/mehr/central/organizations",
  useRouter: () => ({ push: navigation.push }),
}));

vi.mock("../../services/organization-service", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("../../services/organization-service")
  >();

  return {
    ...actual,
    getOrganization: vi.fn(),
  };
});

import { getOrganization } from "../../services/organization-service";
import type { PanelOrganization } from "../../services/organization-service";
import { OrganizationContext } from "../../services/organization-context";
import { OrganizationList } from "../OrganizationList";

const testOrganizations: PanelOrganization[] = [
  {
    id: "org-1",
    name: "رستوران مهر",
    slug: "mehr",
    logo: null,
    description: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "org-2",
    name: "کافه شیرین",
    slug: "shirin",
    logo: null,
    description: "یک کافه دنج",
    createdAt: "2026-02-10T00:00:00.000Z",
    updatedAt: "2026-02-10T00:00:00.000Z",
  },
];

const organizationMembership = {
  organization: testOrganizations[0],
  membership: {
    id: "member-1",
    organizationId: "org-1",
    userId: "user-1",
    role: "owner" as const,
    joinedAt: "2026-01-01T00:00:00.000Z",
    addedBy: null,
  },
};

type ProvidersProps = {
  organizations?: PanelOrganization[] | null;
  organizationRole?: "owner" | "admin" | "member";
  children: React.ReactNode;
};

function Providers({
  organizations = testOrganizations,
  organizationRole = "owner",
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
          <PermissionsContext.Provider
            value={createPermissionsContextValue({ organizationRole })}
          >
            <OrganizationContext.Provider
              value={{
                organizations,
                isLoading: organizations === null,
                isFetching: false,
                isError: false,
                isSuccess: organizations !== null,
              }}
            >
              {children}
            </OrganizationContext.Provider>
          </PermissionsContext.Provider>
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

describe("OrganizationList", () => {
  beforeEach(() => {
    vi.mocked(getOrganization).mockResolvedValue(organizationMembership);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows a spinner while the organizations are not loaded", () => {
    render(
      <Providers organizations={null}>
        <OrganizationList />
      </Providers>,
    );

    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders a table row for every organization with its name, slug, and creation date", () => {
    const { container } = render(
      <Providers>
        <OrganizationList />
      </Providers>,
    );

    const headers = screen.getAllByRole("columnheader");
    expect(headers).toHaveLength(4);
    expect(headers[0]).toHaveTextContent(
      sharedFa.organization.list.columns.name,
    );
    expect(headers[1]).toHaveTextContent(
      sharedFa.organization.list.columns.slug,
    );
    expect(headers[2]).toHaveTextContent(
      sharedFa.organization.list.columns.createdAt,
    );
    expect(headers[3]).toHaveTextContent(
      sharedFa.organization.list.columns.actions,
    );

    const cells = screen.getAllByRole("cell");
    expect(cells).toHaveLength(8);
    expect(cells[0]).toHaveTextContent("رستوران مهر");
    expect(cells[1]).toHaveTextContent("mehr");
    expect(cells[2]).toHaveTextContent("دی");
    expect(
      within(cells[3]).getByRole("button", {
        name: sharedFa.organization.list.edit,
      }),
    ).toBeInTheDocument();
    expect(cells[4]).toHaveTextContent("کافه شیرین");
    expect(cells[5]).toHaveTextContent("shirin");

    expect(getOrganization).not.toHaveBeenCalled();
    expect(container).not.toBeEmptyDOMElement();
  });

  it("hides the edit action when the user cannot update organizations", () => {
    render(
      <Providers organizationRole="member">
        <OrganizationList />
      </Providers>,
    );

    expect(
      screen.queryByRole("button", {
        name: sharedFa.organization.list.edit,
      }),
    ).not.toBeInTheDocument();
    // Viewing workspaces is available to every member.
    expect(
      screen.getAllByRole("button", {
        name: sharedFa.organization.list.viewWorkspaces,
      }),
    ).toHaveLength(2);
  });

  it("navigates to the workspaces page filtered by the organization when the view-workspaces action is clicked", () => {
    render(
      <Providers>
        <OrganizationList />
      </Providers>,
    );

    const viewButtons = screen.getAllByRole("button", {
      name: sharedFa.organization.list.viewWorkspaces,
    });
    expect(viewButtons).toHaveLength(2);

    fireEvent.click(viewButtons[0]);

    expect(navigation.push).toHaveBeenCalledWith(
      "/fa/mehr/central/workspaces?organization=org-1",
    );
  });

  it("navigates to the organization members page filtered by the organization when the view-members action is clicked", () => {
    render(
      <Providers>
        <OrganizationList />
      </Providers>,
    );

    const viewMembersButtons = screen.getAllByRole("button", {
      name: sharedFa.organization.list.viewMembers,
    });
    expect(viewMembersButtons).toHaveLength(2);

    fireEvent.click(viewMembersButtons[0]);

    expect(navigation.push).toHaveBeenCalledWith(
      "/fa/mehr/central/members?organization=org-1",
    );
  });

  it("opens the edit dialog with the organization form when the edit action is clicked", async () => {
    render(
      <Providers>
        <OrganizationList />
      </Providers>,
    );

    const editButtons = screen.getAllByRole("button", {
      name: sharedFa.organization.list.edit,
    });
    expect(editButtons).toHaveLength(2);

    fireEvent.click(editButtons[0]);

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(getOrganization).toHaveBeenCalledWith("org-1");
    });

    const nameInput = await screen.findByLabelText(
      sharedFa.organization.fields.name.label,
    );
    expect(nameInput).toHaveValue("رستوران مهر");
  });
});
