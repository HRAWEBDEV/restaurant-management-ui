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
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";

vi.mock(
  "@/app/[lang]/(panel)/user/services/invitation-service",
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import("@/app/[lang]/(panel)/user/services/invitation-service")
    >();

    return {
      ...actual,
      getOrganizationInvitations: vi.fn(),
      sendInvite: vi.fn(),
      revokeInvite: vi.fn(),
    };
  }
);

import {
  getOrganizationInvitations,
  revokeInvite,
  sendInvite,
} from "@/app/[lang]/(panel)/user/services/invitation-service";
import { InviteUsersDialog } from "../InviteUsersDialog";

const invitedByUser = {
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

const organization = {
  id: "org-1",
  name: "رستوران مهر",
  slug: "mehr",
  logo: null,
  description: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const pendingEntry = {
  invitation: {
    id: "d81f7c2a-1b2c-3d4e-5f60-7a8b9c0d1e2f",
    organizationId: "org-1",
    invitedBy: "user-1",
    invitedUserEmail: "pending@example.com",
    status: "pending" as const,
    expiresAt: "2026-12-10T00:00:00.000Z",
    acceptedAt: null,
    createdAt: "2026-12-03T00:00:00.000Z",
  },
  organization,
  invitedByUser,
};

const invite = sharedFa.organization.members.invite;

function Providers({
  organizationRole = "owner",
  children,
}: {
  organizationRole?: "owner" | "admin" | "member";
  children: React.ReactNode;
}) {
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
            {children}
          </PermissionsContext.Provider>
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

describe("InviteUsersDialog", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the invite trigger button", () => {
    const { container } = render(
      <Providers>
        <InviteUsersDialog organizationId="org-1" />
      </Providers>
    );

    expect(
      screen.getByRole("button", { name: invite.button })
    ).toBeInTheDocument();
    expect(getOrganizationInvitations).not.toHaveBeenCalled();
    expect(container).not.toBeEmptyDOMElement();
  });

  it("loads and lists the pending invitations when opened", async () => {
    vi.mocked(getOrganizationInvitations).mockResolvedValue({
      invitations: [pendingEntry],
    });

    render(
      <Providers>
        <InviteUsersDialog organizationId="org-1" />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: invite.button }));

    await waitFor(() => {
      expect(getOrganizationInvitations).toHaveBeenCalledWith({
        status: "pending",
      });
    });

    await waitFor(() => {
      expect(screen.getByText("pending@example.com")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: invite.cancelButton })
    ).toBeInTheDocument();
  });

  it("sends an invitation from the email field", async () => {
    vi.mocked(getOrganizationInvitations).mockResolvedValue({
      invitations: [],
    });
    vi.mocked(sendInvite).mockResolvedValue({
      invitation: pendingEntry.invitation,
    });

    render(
      <Providers>
        <InviteUsersDialog organizationId="org-1" />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: invite.button }));

    const emailInput = await screen.findByPlaceholderText(
      invite.emailPlaceholder
    );
    fireEvent.change(emailInput, { target: { value: "new@example.com" } });

    const sendButton = await screen.findByRole("button", {
      name: invite.send,
    });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(sendInvite).toHaveBeenCalledWith({
        invitedUserEmail: "new@example.com",
      });
    });
  });

  it("shows a validation error for an invalid email instead of sending", async () => {
    vi.mocked(getOrganizationInvitations).mockResolvedValue({
      invitations: [],
    });

    render(
      <Providers>
        <InviteUsersDialog organizationId="org-1" />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: invite.button }));

    const emailInput = await screen.findByPlaceholderText(
      invite.emailPlaceholder
    );
    fireEvent.change(emailInput, { target: { value: "not-an-email" } });

    const sendButton = await screen.findByRole("button", {
      name: invite.send,
    });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(screen.getByText(invite.errors.invalid)).toBeInTheDocument();
    });
    expect(sendInvite).not.toHaveBeenCalled();
  });

  it("cancels a pending invitation through its cancel button", async () => {
    vi.mocked(getOrganizationInvitations).mockResolvedValue({
      invitations: [pendingEntry],
    });
    vi.mocked(revokeInvite).mockResolvedValue({
      invitation: { ...pendingEntry.invitation, status: "revoked" },
    });

    render(
      <Providers>
        <InviteUsersDialog organizationId="org-1" />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: invite.button }));

    const cancelButton = await screen.findByRole("button", {
      name: invite.cancelButton,
    });
    fireEvent.click(cancelButton);

    await waitFor(() => {
      expect(revokeInvite).toHaveBeenCalledWith(pendingEntry.invitation.id);
    });
  });

  it("hides the pending invitations and revoke actions without organization:invitation:revoke", async () => {
    vi.mocked(getOrganizationInvitations).mockResolvedValue({
      invitations: [pendingEntry],
    });

    render(
      <Providers organizationRole="member">
        <InviteUsersDialog organizationId="org-1" />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: invite.button }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: invite.send })
      ).toBeInTheDocument();
    });

    expect(
      screen.queryByText(invite.pendingTitle)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: invite.cancelButton })
    ).not.toBeInTheDocument();
    expect(getOrganizationInvitations).not.toHaveBeenCalled();
  });
});
