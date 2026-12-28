import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleContext } from "@/internalization/locale-context";
import { localeNames } from "@/internalization/localications";

const {
  getMyInvitations,
  acceptInvite,
  declineInvite,
  WORKSPACES_PATH,
  toast,
} = vi.hoisted(() => ({
  getMyInvitations: vi.fn(),
  acceptInvite: vi.fn(),
  declineInvite: vi.fn(),
  WORKSPACES_PATH: "/v1/workspaces",
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("sonner", () => ({ toast }));

vi.mock("@/app/[lang]/(panel)/user/services/invitation-service", () => ({
  INVITATIONS_PATH: "/v1/invitations",
  acceptInvite,
  declineInvite,
  getAcceptInviteErrorStatus: vi.fn(() => null),
  getDeclineInviteErrorStatus: vi.fn(() => null),
  getMyInvitations,
  getMyInvitationsErrorStatus: vi.fn(() => null),
}));

vi.mock(
  "@/app/[lang]/(panel)/workspaces/services/workspace-service",
  () => ({ WORKSPACES_PATH })
);

import { InboxList } from "../InboxList";
import {
  getAcceptInviteErrorStatus,
  getDeclineInviteErrorStatus,
} from "@/app/[lang]/(panel)/user/services/invitation-service";

const organization = {
  id: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
  name: "رستوران",
  slug: "restaurant",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const invitedByUser = {
  id: "user-1",
  name: "سارا محمدی",
  email: "sara@example.com",
  emailVerified: true,
  image: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  username: "sara.mohamadi",
  displayUsername: "sara.mohamadi",
  firstName: "سارا",
  lastName: "محمدی",
};

const invitationEntry = {
  invitation: {
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    organizationId: organization.id,
    invitedBy: "user-1",
    invitedUserEmail: "ali@example.com",
    status: "pending",
    expiresAt: "2026-12-10T00:00:00.000Z",
    acceptedAt: null,
    createdAt: "2026-12-03T00:00:00.000Z",
  },
  organization,
  invitedByUser,
};

function Providers({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return (
    <DictionaryProvider
      activity={activityFa}
      meta={metaFa}
      shared={sharedFa}
      settings={settingsFa}
      shortcuts={shortcutsFa}
    >
      <LocaleContext.Provider
        value={{
          locale: "fa",
          ...localeNames.fa,
          userLocaleTimeZone: "Asia/Tehran",
        }}
      >
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </LocaleContext.Provider>
    </DictionaryProvider>
  );
}

describe("InboxList", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders pending invitations with the organization and inviter", async () => {
    getMyInvitations.mockResolvedValueOnce({
      invitations: [invitationEntry],
    });

    render(
      <Providers>
        <InboxList />
      </Providers>
    );

    await waitFor(() => {
      expect(screen.getByText(organization.name)).toBeInTheDocument();
    });

    expect(
      screen.getByText(
        `${settingsFa.inbox.invitedBy} ${invitedByUser.firstName} ${invitedByUser.lastName}`
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: settingsFa.inbox.accept })
    ).toBeInTheDocument();
    expect(getMyInvitations).toHaveBeenCalledWith({ status: "pending" });
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("shows the empty state when there are no invitations", async () => {
    getMyInvitations.mockResolvedValueOnce({ invitations: [] });

    render(
      <Providers>
        <InboxList />
      </Providers>
    );

    await waitFor(() => {
      expect(screen.getByText(settingsFa.inbox.empty)).toBeInTheDocument();
    });
  });

  it("accepts an invitation through the accept button", async () => {
    getMyInvitations.mockResolvedValueOnce({
      invitations: [invitationEntry],
    });
    acceptInvite.mockResolvedValueOnce({
      invitation: { ...invitationEntry.invitation, status: "accepted" },
      member: {
        id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
        organizationId: organization.id,
        userId: invitedByUser.id,
        role: "member",
        joinedAt: "2026-12-05T00:00:00.000Z",
        addedBy: null,
      },
    });

    render(
      <Providers>
        <InboxList />
      </Providers>
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: settingsFa.inbox.accept })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: settingsFa.inbox.accept })
    );

    await waitFor(() => {
      expect(acceptInvite).toHaveBeenCalledWith({
        organizationId: organization.id,
        invitationId: invitationEntry.invitation.id,
      });
    });
    expect(toast.success).toHaveBeenCalledWith(settingsFa.inbox.success);
  });

  it("reports a failed accept through a toast", async () => {
    getMyInvitations.mockResolvedValueOnce({
      invitations: [invitationEntry],
    });
    acceptInvite.mockRejectedValueOnce(
      Object.assign(new Error("conflict"), {
        isAxiosError: true,
        response: { status: 409 },
      })
    );
    vi.mocked(getAcceptInviteErrorStatus).mockReturnValueOnce(409);

    render(
      <Providers>
        <InboxList />
      </Providers>
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: settingsFa.inbox.accept })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: settingsFa.inbox.accept })
    );

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(settingsFa.inbox.errors.conflict);
    });
  });

  it("declines an invitation through the decline button", async () => {
    getMyInvitations.mockResolvedValueOnce({
      invitations: [invitationEntry],
    });
    declineInvite.mockResolvedValueOnce({
      invitation: { ...invitationEntry.invitation, status: "declined" },
    });

    render(
      <Providers>
        <InboxList />
      </Providers>
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: settingsFa.inbox.decline })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: settingsFa.inbox.decline })
    );

    await waitFor(() => {
      expect(declineInvite).toHaveBeenCalledWith({
        organizationId: organization.id,
        invitationId: invitationEntry.invitation.id,
      });
    });
    expect(toast.success).toHaveBeenCalledWith(
      settingsFa.inbox.declineSuccess
    );
  });

  it("reports a failed decline through a toast", async () => {
    getMyInvitations.mockResolvedValueOnce({
      invitations: [invitationEntry],
    });
    declineInvite.mockRejectedValueOnce(
      Object.assign(new Error("conflict"), {
        isAxiosError: true,
        response: { status: 409 },
      })
    );
    vi.mocked(getDeclineInviteErrorStatus).mockReturnValueOnce(409);

    render(
      <Providers>
        <InboxList />
      </Providers>
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: settingsFa.inbox.decline })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: settingsFa.inbox.decline })
    );

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        settingsFa.inbox.declineErrors.conflict
      );
    });
  });
});
