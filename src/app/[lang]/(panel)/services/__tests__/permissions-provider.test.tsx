import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, type AxiosResponse } from "axios";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { shouldRetryQuery } from "@/services/react-query-provider";

const {
  activeWorkspaceContext,
  getPermissions,
  getWorkspace,
  push,
  replace,
  workspacesContext,
} = vi.hoisted(() => ({
  activeWorkspaceContext: {
    current: {
      activeOrganization: null as unknown,
      activeWorkspace: null as unknown,
      switchToWorkspace: vi.fn(),
    },
  },
  getPermissions: vi.fn(),
  getWorkspace: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  workspacesContext: { current: { workspaces: null as unknown } },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/fa/restaurant/main-branch",
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
}));

vi.mock("../active-workspace-context", () => ({
  useActiveWorkspace: () => activeWorkspaceContext.current,
}));

vi.mock("../../workspaces/services/workspace-context", () => ({
  useWorkspaces: () => workspacesContext.current,
}));

vi.mock(
  "../../workspaces/services/permission-service",
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import("../../workspaces/services/permission-service")
    >();

    return { ...actual, getPermissions };
  }
);

vi.mock(
  "../../workspaces/services/workspace-service",
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import("../../workspaces/services/workspace-service")
    >();

    return { ...actual, getWorkspace };
  }
);

import { UserContext } from "../user-context";
import { usePermissions } from "../permissions-context";
import { PermissionsProvider } from "../PermissionsProvider";

const ORGANIZATION_ID = "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01";
const WORKSPACE_ID = "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01";

const panelOrganization = {
  id: ORGANIZATION_ID,
  name: "Restaurant",
  slug: "restaurant",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const panelWorkspace = {
  id: WORKSPACE_ID,
  organizationId: ORGANIZATION_ID,
  name: "Main Branch",
  slug: "main-branch",
  description: null,
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const permissionsResponse = {
  levels: {
    organization: {
      roles: {
        owner: ["organization:read", "workspace:read", "workspace:create"],
        admin: ["organization:user:create"],
        member: [],
      },
    },
    workspace: {
      roles: {
        admin: ["workspace:read", "catalog:read", "order:create"],
        member: [],
      },
    },
  },
};

const workspaceDetailResponse = {
  workspace: panelWorkspace,
  organization: panelOrganization,
  membership: {
    id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
    organizationId: ORGANIZATION_ID,
    userId: "user-1",
    role: "owner",
    joinedAt: "2026-01-01T00:00:00.000Z",
    addedBy: null,
  },
  workspaceMembership: {
    id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    workspaceId: WORKSPACE_ID,
    organizationMemberId: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
    organizationId: ORGANIZATION_ID,
    role: "admin",
    joinedAt: "2026-01-01T00:00:00.000Z",
    addedBy: null,
  },
};

const loadedUserContextValue = {
  user: null,
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

const pendingUserContextValue = {
  user: null,
  isLoading: true,
  isFetching: false,
  isError: false,
  isSuccess: false,
};

function axiosErrorWithStatus(status: number): AxiosError {
  const error = new AxiosError("Request failed");

  error.response = {
    status,
    statusText: "Error",
    headers: {},
    config: {} as AxiosResponse["config"],
    data: {},
  } as AxiosResponse;

  return error;
}

function setActiveWorkspaceContext(
  activeOrganization: unknown,
  activeWorkspace: unknown
) {
  activeWorkspaceContext.current = {
    activeOrganization,
    activeWorkspace,
    switchToWorkspace: vi.fn(),
  };
}

function setWorkspacesWithMembership(role: string) {
  workspacesContext.current = {
    workspaces: [
      {
        workspace: panelWorkspace,
        organization: panelOrganization,
        member: {
          id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
          organizationId: ORGANIZATION_ID,
          userId: "user-1",
          role,
          joinedAt: "2026-01-01T00:00:00.000Z",
          addedBy: null,
        },
      },
    ],
  };
}

function PermissionsProbe() {
  const {
    isLoading,
    isSuccess,
    isError,
    activeOrganizationRole,
    activeWorkspaceRole,
    getRolePermissions,
    hasPermission,
    canOrganization,
    canWorkspace,
    can,
  } = usePermissions();

  return (
    <div>
      <span data-testid="probe-loading">{String(isLoading)}</span>
      <span data-testid="probe-success">{String(isSuccess)}</span>
      <span data-testid="probe-error">{String(isError)}</span>
      <span data-testid="probe-org-role">
        {activeOrganizationRole ?? "none"}
      </span>
      <span data-testid="probe-workspace-role">
        {activeWorkspaceRole ?? "none"}
      </span>
      <span data-testid="probe-grants">
        {getRolePermissions("organization", "admin").join(",")}
      </span>
      <span data-testid="probe-has-permission">
        {String(hasPermission("workspace", "order:create", "admin"))}
      </span>
      <span data-testid="probe-can-organization">
        {String(canOrganization("organization:read"))}
      </span>
      <span data-testid="probe-can-organization-explicit-allow">
        {String(canOrganization("organization:user:create", "admin"))}
      </span>
      <span data-testid="probe-can-organization-explicit-deny">
        {String(canOrganization("organization:read", "member"))}
      </span>
      <span data-testid="probe-can-workspace">
        {String(canWorkspace("catalog:read"))}
      </span>
      <span data-testid="probe-can">{String(can("workspace:read"))}</span>
      <span data-testid="probe-can-catalog">{String(can("catalog:read"))}</span>
    </div>
  );
}

type RenderPanelOptions = {
  userContextValue?: typeof loadedUserContextValue;
  withActiveOrganization?: boolean;
  withActiveWorkspace?: boolean;
  withWorkspaces?: boolean;
};

function renderPanel(
  children: ReactNode,
  {
    userContextValue = loadedUserContextValue,
    withActiveOrganization = true,
    withActiveWorkspace = true,
    withWorkspaces = true,
  }: RenderPanelOptions = {}
) {
  setActiveWorkspaceContext(
    withActiveOrganization ? panelOrganization : null,
    withActiveWorkspace ? panelWorkspace : null
  );

  if (withWorkspaces) {
    setWorkspacesWithMembership("owner");
  } else {
    workspacesContext.current = { workspaces: null };
  }

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retryDelay: 0, retry: shouldRetryQuery },
    },
  });

  return {
    ...render(
      <LocaleProvider locale="fa">
        <DictionaryProvider
      activity={activityFa}
          meta={metaFa}
          shared={sharedFa}
          settings={settingsFa}
          shortcuts={shortcutsFa}
        >
          <QueryClientProvider client={queryClient}>
            <UserContext.Provider value={userContextValue}>
              <PermissionsProvider>{children}</PermissionsProvider>
            </UserContext.Provider>
          </QueryClientProvider>
        </DictionaryProvider>
      </LocaleProvider>
    ),
    queryClient,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  setActiveWorkspaceContext(null, null);
  workspacesContext.current = { workspaces: null };
});

describe("PermissionsProvider", () => {
  test("does not fetch permissions until the user info query succeeds", async () => {
    getPermissions.mockReturnValue(new Promise(() => {}));

    const { queryByTestId } = renderPanel(<div data-testid="panel">panel</div>, {
      userContextValue: pendingUserContextValue,
    });

    await waitFor(() => expect(getPermissions).not.toHaveBeenCalled());
    expect(queryByTestId("panel")).toBeInTheDocument();
  });

  test("fetches the catalog and the active workspace membership once user info succeeds", async () => {
    getPermissions.mockResolvedValue(permissionsResponse);
    getWorkspace.mockResolvedValue(workspaceDetailResponse);

    const { getByTestId, queryByRole } = renderPanel(<PermissionsProbe />);

    // probe-success requires the catalog query; the owner fallback resolves
    // the workspace role before it, so the role probe alone proves nothing.
    await waitFor(() =>
      expect(getByTestId("probe-success").textContent).toBe("true")
    );

    await waitFor(() =>
      expect(getByTestId("probe-workspace-role").textContent).toBe("admin")
    );

    expect(getPermissions).toHaveBeenCalled();
    expect(getWorkspace).toHaveBeenCalledWith(WORKSPACE_ID);
    expect(getByTestId("probe-org-role").textContent).toBe("owner");
    expect(getByTestId("probe-grants").textContent).toBe(
      "organization:user:create"
    );
    expect(getByTestId("probe-has-permission").textContent).toBe("true");
    expect(getByTestId("probe-can-organization").textContent).toBe("true");
    expect(
      getByTestId("probe-can-organization-explicit-allow").textContent
    ).toBe("true");
    expect(
      getByTestId("probe-can-organization-explicit-deny").textContent
    ).toBe("false");
    expect(getByTestId("probe-can-workspace").textContent).toBe("true");
    expect(getByTestId("probe-can").textContent).toBe("true");
    expect(getByTestId("probe-can-catalog").textContent).toBe("true");
    expect(getByTestId("probe-success").textContent).toBe("true");
    expect(getByTestId("probe-error").textContent).toBe("false");
    expect(queryByRole("status")).not.toBeInTheDocument();
  });

  test("keeps the workspace role null and canWorkspace false when no workspace is active", async () => {
    getPermissions.mockResolvedValue(permissionsResponse);

    const { getByTestId } = renderPanel(<PermissionsProbe />, {
      withActiveWorkspace: false,
    });

    await waitFor(() =>
      expect(getByTestId("probe-can-organization").textContent).toBe("true")
    );

    expect(getWorkspace).not.toHaveBeenCalled();
    expect(getByTestId("probe-workspace-role").textContent).toBe("none");
    expect(getByTestId("probe-can-workspace").textContent).toBe("false");
    expect(getByTestId("probe-can").textContent).toBe("true");
    expect(getByTestId("probe-can-catalog").textContent).toBe("false");
  });

  test("checks an explicit organization role even when no organization is active", async () => {
    getPermissions.mockResolvedValue(permissionsResponse);
    getWorkspace.mockResolvedValue(workspaceDetailResponse);

    const { getByTestId } = renderPanel(<PermissionsProbe />, {
      withWorkspaces: false,
    });

    await waitFor(() =>
      expect(getByTestId("probe-success").textContent).toBe("true")
    );

    expect(getByTestId("probe-org-role").textContent).toBe("none");
    expect(getByTestId("probe-can-organization").textContent).toBe("false");
    expect(
      getByTestId("probe-can-organization-explicit-allow").textContent
    ).toBe("true");
  });

  test("resolves the implicit admin role for organization owners without an explicit workspace membership", async () => {
    // The engine's workspaceRoleMiddleware short-circuits organization
    // owners to the workspace admin role before the membership row is read,
    // so canWorkspace must not deny them when workspaceMembership is null.
    getPermissions.mockResolvedValue(permissionsResponse);
    getWorkspace.mockResolvedValue({
      ...workspaceDetailResponse,
      workspaceMembership: null,
    });

    const { getByTestId } = renderPanel(<PermissionsProbe />);

    await waitFor(() =>
      expect(getByTestId("probe-success").textContent).toBe("true")
    );

    expect(getByTestId("probe-workspace-role").textContent).toBe("admin");
    expect(getByTestId("probe-can-workspace").textContent).toBe("true");
  });

  test("does not grant the implicit admin role to organization members", async () => {
    getPermissions.mockResolvedValue(permissionsResponse);
    getWorkspace.mockResolvedValue({
      ...workspaceDetailResponse,
      workspaceMembership: null,
    });

    const { getByTestId } = renderPanel(<PermissionsProbe />);

    // The workspaces list feeds the organization role; a plain member holds
    // no implicit workspace role.
    setWorkspacesWithMembership("member");

    await waitFor(() =>
      expect(getByTestId("probe-success").textContent).toBe("true")
    );

    expect(getByTestId("probe-workspace-role").textContent).toBe("none");
    expect(getByTestId("probe-can-workspace").textContent).toBe("false");
  });

  test("renders a full page error when the active workspace role lookup fails", async () => {
    getPermissions.mockResolvedValue(permissionsResponse);
    getWorkspace.mockRejectedValue(new AxiosError("Network Error"));

    const { getByRole } = renderPanel(<div data-testid="panel">panel</div>);

    expect(
      await waitFor(() =>
        getByRole("button", { name: sharedFa.fullScreenError.retry })
      )
    ).toBeInTheDocument();
  });

  test("signs out when the catalog query fails with 401", async () => {
    getPermissions.mockRejectedValue(axiosErrorWithStatus(401));
    getWorkspace.mockResolvedValue(workspaceDetailResponse);

    const { queryByTestId } = renderPanel(<div data-testid="panel">panel</div>);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/fa/sign-in"));
    expect(queryByTestId("panel")).toBeInTheDocument();
  });

  test("renders a full page error with retry on non-401 failures", async () => {
    getPermissions
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockResolvedValueOnce(permissionsResponse);
    getWorkspace.mockResolvedValue(workspaceDetailResponse);

    const { getByRole, getByTestId } = renderPanel(<PermissionsProbe />);

    const retryButton = await waitFor(
      () => getByRole("button", { name: sharedFa.fullScreenError.retry }),
      { timeout: 3000 }
    );

    fireEvent.click(retryButton);

    await waitFor(() =>
      expect(getByTestId("probe-can-organization").textContent).toBe("true")
    );
  });

  test("usePermissions throws outside of PermissionsProvider", () => {
    expect(() => render(<PermissionsProbe />)).toThrow(
      "outside of its provider"
    );
  });
});
