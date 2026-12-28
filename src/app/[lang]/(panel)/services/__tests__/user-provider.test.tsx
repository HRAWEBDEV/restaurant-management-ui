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
import type {
  PanelUser,
  UserResponse,
} from "../../user/services/user-service";

const { getUserInfo, replace } = vi.hoisted(() => ({
  getUserInfo: vi.fn<() => Promise<UserResponse>>(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("../../user/services/user-service", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("../../user/services/user-service")
  >();

  return { ...actual, getUserInfo };
});

import { useUser } from "../user-context";
import { UserProvider } from "../UserProvider";

const panelUser: PanelUser = {
  id: "user-1",
  name: "Hamid Wise",
  email: "hamid@example.com",
  emailVerified: true,
  image: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  username: null,
  displayUsername: null,
  firstName: "Hamid",
  lastName: "Wise",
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

function UserProbe() {
  const { user, isLoading, isFetching, isError, isSuccess } = useUser();

  return (
    <div>
      <span data-testid="user-probe">{user?.name ?? "no-user"}</span>
      <span data-testid="user-loading">{String(isLoading)}</span>
      <span data-testid="user-fetching">{String(isFetching)}</span>
      <span data-testid="user-error">{String(isError)}</span>
      <span data-testid="user-success">{String(isSuccess)}</span>
    </div>
  );
}

function renderPanel(children: React.ReactNode) {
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
            <UserProvider>{children}</UserProvider>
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

describe("UserProvider", () => {
  test("shows a loading overlay over the panel while user info is fetching", () => {
    getUserInfo.mockReturnValue(new Promise(() => {}));

    const { getByRole, getByTestId } = renderPanel(
      <div data-testid="panel">panel</div>,
    );

    expect(getByRole("status")).toBeInTheDocument();
    expect(getByTestId("panel")).toBeInTheDocument();
  });

  test("renders the panel and exposes the user once the query succeeds", async () => {
    getUserInfo.mockResolvedValue({ user: panelUser });

    const { getByTestId, queryByRole, queryByTestId, queryClient } =
      renderPanel(<UserProbe />);

    await waitFor(() =>
      expect(getByTestId("user-probe").textContent).toBe("Hamid Wise"),
    );
    expect(queryByRole("status")).not.toBeInTheDocument();
    expect(queryByTestId("user-loading")?.textContent).toBe("false");
    expect(queryByTestId("user-fetching")?.textContent).toBe("false");
    expect(queryByTestId("user-error")?.textContent).toBe("false");
    expect(queryByTestId("user-success")?.textContent).toBe("true");

    const query = queryClient.getQueryCache().getAll()[0];

    expect(query.queryKey).toEqual(["/v1/users/info"]);
  });

  test("redirects to sign-in when the query fails with 401", async () => {
    getUserInfo.mockRejectedValue(axiosErrorWithStatus(401));

    const { queryByTestId } = renderPanel(
      <div data-testid="panel">panel</div>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/fa/sign-in"));
    expect(queryByTestId("panel")).toBeInTheDocument();
  });

  test("renders a full page error with retry on non-401 failures", async () => {
    getUserInfo
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockResolvedValueOnce({ user: panelUser });

    const { getByRole, getByTestId, queryByRole, queryByTestId } =
      renderPanel(<UserProbe />);

    const retryButton = await waitFor(
      () => getByRole("button", { name: sharedFa.fullScreenError.retry }),
      { timeout: 3000 },
    );

    expect(queryByRole("heading", { name: sharedFa.fullScreenError.title }))
      .toBeInTheDocument();
    expect(queryByTestId("user-probe")).not.toBeInTheDocument();

    fireEvent.click(retryButton);

    await waitFor(() =>
      expect(getByTestId("user-probe").textContent).toBe("Hamid Wise"),
    );
  });

  test("useUser throws outside of UserProvider", () => {
    expect(() => render(<UserProbe />)).toThrow("outside of its provider");
  });
});
