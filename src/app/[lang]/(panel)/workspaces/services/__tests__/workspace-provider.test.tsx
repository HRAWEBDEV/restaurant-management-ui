import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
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
import type { PanelUser } from "../../../user/services/user-service";
import {
  UserContext,
  type UserContextValue,
} from "../../../services/user-context";
import type {
  PanelOrganization,
  PanelOrganizationMember,
} from "../../../organizations/services/organization-service";
import type {
  GetWorkspacesResponse,
  PanelWorkspace,
} from "../workspace-service";

const { getWorkspaces, replace } = vi.hoisted(() => ({
  getWorkspaces: vi.fn<() => Promise<GetWorkspacesResponse>>(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("../workspace-service", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("../workspace-service")
  >();

  return { ...actual, getWorkspaces };
});

import { useWorkspaces } from "../workspace-context";
import { WorkspaceProvider } from "../WorkspaceProvider";

const panelOrganization: PanelOrganization = {
  id: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
  name: "Restaurant",
  slug: "restaurant",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const panelOrganizationMember: PanelOrganizationMember = {
  id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
  organizationId: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
  userId: "user-1",
  role: "owner",
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: null,
};

const panelWorkspace: PanelWorkspace = {
  id: "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01",
  organizationId: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
  name: "Main Branch",
  slug: "main-branch",
  description: null,
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  currency: "EUR",
  timezone: "Europe/Berlin",
  businessDayBoundary: "04:00",
  minorUnits: 2,
};

const workspacesResponse: GetWorkspacesResponse = {
  workspaces: [
    {
      workspace: panelWorkspace,
      organization: panelOrganization,
      member: panelOrganizationMember,
    },
  ],
};

const panelUser: PanelUser = {
  id: "user-1",
  name: "Hamid",
  email: "hamid@example.com",
  emailVerified: true,
  image: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  username: "hamid",
  displayUsername: "hamid",
  firstName: "Hamid",
  lastName: "Wise",
};

const loadedUserContextValue: UserContextValue = {
  user: panelUser,
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

const pendingUserContextValue: UserContextValue = {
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

function WorkspaceProbe() {
  const { workspaces, isLoading, isFetching, isError, isSuccess } =
    useWorkspaces();

  return (
    <div>
      <span data-testid="workspace-probe">
        {workspaces?.[0]?.workspace.name ?? "no-workspace"}
      </span>
      <span data-testid="workspace-loading">{String(isLoading)}</span>
      <span data-testid="workspace-fetching">{String(isFetching)}</span>
      <span data-testid="workspace-error">{String(isError)}</span>
      <span data-testid="workspace-success">{String(isSuccess)}</span>
    </div>
  );
}

type RenderPanelOptions = {
  userContextValue?: UserContextValue;
};

function renderPanel(
  children: React.ReactNode,
  { userContextValue = loadedUserContextValue }: RenderPanelOptions = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retryDelay: 0, retry: shouldRetryQuery },
    },
  });

  const { getByRole, queryByRole, queryByTestId, getByTestId, ...rest } =
    render(
      <LocaleProvider locale="fa">
        <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
          <QueryClientProvider client={queryClient}>
            <UserContext.Provider value={userContextValue}>
              <WorkspaceProvider>{children}</WorkspaceProvider>
            </UserContext.Provider>
          </QueryClientProvider>
        </DictionaryProvider>
      </LocaleProvider>,
    );

  return {
    getByRole,
    getByTestId,
    queryByRole,
    queryByTestId,
    queryClient,
    ...rest,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("WorkspaceProvider", () => {
  test("does not fetch workspaces until the user info query succeeds", async () => {
    getWorkspaces.mockReturnValue(new Promise(() => {}));

    const { queryByTestId, queryByRole } = renderPanel(
      <div data-testid="panel">panel</div>,
      { userContextValue: pendingUserContextValue },
    );

    await waitFor(() => expect(getWorkspaces).not.toHaveBeenCalled());
    expect(queryByTestId("panel")).toBeInTheDocument();
    expect(queryByRole("status")).not.toBeInTheDocument();
  });

  test("shows a loading overlay over the panel while workspaces are fetching", () => {
    getWorkspaces.mockReturnValue(new Promise(() => {}));

    const { getByRole, getByTestId } = renderPanel(
      <div data-testid="panel">panel</div>,
    );

    expect(getByRole("status")).toBeInTheDocument();
    expect(getByTestId("panel")).toBeInTheDocument();
  });

  test("renders the panel and exposes the workspaces once the query succeeds", async () => {
    getWorkspaces.mockResolvedValue(workspacesResponse);

    const { getByTestId, queryByRole, queryByTestId, queryClient } =
      renderPanel(<WorkspaceProbe />);

    await waitFor(() =>
      expect(getByTestId("workspace-probe").textContent).toBe("Main Branch"),
    );
    expect(queryByRole("status")).not.toBeInTheDocument();
    expect(queryByTestId("workspace-loading")?.textContent).toBe("false");
    expect(queryByTestId("workspace-fetching")?.textContent).toBe("false");
    expect(queryByTestId("workspace-error")?.textContent).toBe("false");
    expect(queryByTestId("workspace-success")?.textContent).toBe("true");

    const query = queryClient.getQueryCache().getAll()[0];

    expect(query.queryKey).toEqual(["/v1/workspaces"]);
  });

  test("redirects to sign-in when the query fails with 401", async () => {
    getWorkspaces.mockRejectedValue(axiosErrorWithStatus(401));

    const { queryByTestId, queryByRole } = renderPanel(
      <div data-testid="panel">panel</div>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/fa/sign-in"));
    expect(queryByTestId("panel")).toBeInTheDocument();
    expect(queryByRole("status")).toBeInTheDocument();
  });

  test("renders a full page error with retry on non-401 failures", async () => {
    getWorkspaces
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockResolvedValueOnce(workspacesResponse);

    const { getByRole, getByTestId } = renderPanel(<WorkspaceProbe />);

    const retryButton = await waitFor(
      () => getByRole("button", { name: sharedFa.fullScreenError.retry }),
      { timeout: 3000 },
    );

    fireEvent.click(retryButton);

    await waitFor(() =>
      expect(getByTestId("workspace-probe").textContent).toBe("Main Branch"),
    );
  });

  test("useWorkspaces throws outside of WorkspaceProvider", () => {
    expect(() => render(<WorkspaceProbe />)).toThrow("outside of its provider");
  });
});
