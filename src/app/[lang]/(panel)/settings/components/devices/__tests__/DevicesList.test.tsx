import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";

import { type AuthSession } from "@/app/[lang]/(panel)/user/services/user-service";

import { DevicesList } from "../DevicesList";

const serviceMocks = vi.hoisted(() => ({
  listSessions: vi.fn(),
  revokeSession: vi.fn(),
}));

vi.mock("@/app/[lang]/(panel)/user/services/user-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/app/[lang]/(panel)/user/services/user-service")
    >();

  return {
    ...actual,
    listSessions: serviceMocks.listSessions,
    revokeSession: serviceMocks.revokeSession,
  };
});

const testSessions: AuthSession[] = [
  {
    id: "session-current",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    expiresAt: "2027-01-01T00:00:00.000Z",
    ipAddress: "1.2.3.4",
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    isCurrent: true,
  },
  {
    id: "session-other",
    createdAt: "2026-11-20T00:00:00.000Z",
    updatedAt: "2026-11-20T00:00:00.000Z",
    expiresAt: "2026-12-20T00:00:00.000Z",
    ipAddress: null,
    userAgent: null,
    isCurrent: false,
  },
];

function renderDevicesList() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <DictionaryProvider
      activity={activityFa}
      meta={metaFa}
      shared={sharedFa}
      settings={settingsFa}
      shortcuts={shortcutsFa}
    >
      <LocaleProvider locale="fa">
        <QueryClientProvider client={queryClient}>
          <DevicesList />
        </QueryClientProvider>
      </LocaleProvider>
    </DictionaryProvider>,
  );
}

describe("DevicesList", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders every session and marks the current one without a revoke button", async () => {
    serviceMocks.listSessions.mockResolvedValue({ sessions: testSessions });

    renderDevicesList();

    await waitFor(() => {
      expect(screen.getByText("دستگاه‌های فعال")).toBeInTheDocument();
    });

    expect(screen.getByText("Chrome 131 · Windows")).toBeInTheDocument();
    expect(screen.getByText("دستگاه ناشناس")).toBeInTheDocument();
    expect(screen.getByText("دستگاه فعلی")).toBeInTheDocument();

    const listItems = screen.getAllByRole("listitem");
    expect(listItems).toHaveLength(testSessions.length);

    // Only the non-current session offers revoke; the current one just
    // gets the badge.
    expect(
      screen.getAllByRole("button", { name: "خروج از این دستگاه" }),
    ).toHaveLength(1);
    expect(
      listItems.some(
        (item) =>
          item.textContent?.includes("دستگاه فعلی") &&
          item.querySelector('button[aria-label="خروج از این دستگاه"]'),
      ),
    ).toBe(false);
  });

  it("revokes a non-current session through its button", async () => {
    serviceMocks.listSessions.mockResolvedValue({ sessions: testSessions });
    serviceMocks.revokeSession.mockResolvedValue({ success: true });

    renderDevicesList();

    const revokeButton = await screen.findByRole("button", {
      name: "خروج از این دستگاه",
    });

    fireEvent.click(revokeButton);

    await waitFor(() => {
      expect(serviceMocks.revokeSession).toHaveBeenCalledWith({
        id: "session-other",
      });
    });
  });

  it("shows the sign-in required message when the request is unauthorized", async () => {
    const unauthorizedError = Object.assign(new Error("Unauthorized"), {
      isAxiosError: true,
      response: { status: 401 },
    });

    serviceMocks.listSessions.mockRejectedValue(unauthorizedError);

    renderDevicesList();

    await waitFor(() => {
      expect(screen.getByText("برای این کار باید وارد شوید.")).toBeInTheDocument();
    });
  });

  it("shows the empty state when there are no sessions", async () => {
    serviceMocks.listSessions.mockResolvedValue({ sessions: [] });

    renderDevicesList();

    await waitFor(() => {
      expect(screen.getByText("هیچ دستگاه فعالی یافت نشد.")).toBeInTheDocument();
    });
  });
});
