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

vi.mock("../../services/organization-service", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("../../services/organization-service")
  >();

  return {
    ...actual,
    createOrganizationUser: vi.fn(),
  };
});

import { createOrganizationUser } from "../../services/organization-service";
import { CreateOrganizationUserDialog } from "../CreateOrganizationUserDialog";

const createdUser = {
  id: "user-2",
  name: "مریم احمدی",
  email: "maryam@example.com",
  emailVerified: false,
  image: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  username: "maryam.ahmadi",
  displayUsername: "maryam.ahmadi",
  firstName: "مریم",
  lastName: "احمدی",
};

const createdMember = {
  id: "c232ab00-9414-11e1-9b23-0800200c9a66",
  organizationId: "org-1",
  userId: "user-2",
  role: "member" as const,
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: "user-1",
};

const createdWorkspaceMember = {
  id: "5f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  organizationMemberId: createdMember.id,
  organizationId: "org-1",
  role: "member" as const,
  joinedAt: "2026-01-01T00:00:00.000Z",
  addedBy: "user-1",
};

const create = sharedFa.organization.members.create;

function Providers({ children }: { children: React.ReactNode }) {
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
          {children}
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

function openDialog(activeWorkspaceId: string | null) {
  render(
    <Providers>
      <CreateOrganizationUserDialog
        organizationId="org-1"
        activeWorkspaceId={activeWorkspaceId}
      />
    </Providers>
  );

  fireEvent.click(screen.getByRole("button", { name: create.button }));
}

async function fillAndSubmit() {
  const firstNameInput = await screen.findByPlaceholderText(
    create.fields.firstName.placeholder
  );
  const lastNameInput = screen.getByPlaceholderText(
    create.fields.lastName.placeholder
  );
  const emailInput = screen.getByPlaceholderText(
    create.fields.email.placeholder
  );
  const passwordInput = screen.getByPlaceholderText(
    create.fields.password.placeholder
  );

  fireEvent.change(firstNameInput, { target: { value: "مریم" } });
  fireEvent.change(lastNameInput, { target: { value: "احمدی" } });
  fireEvent.change(emailInput, { target: { value: "maryam@example.com" } });
  fireEvent.change(passwordInput, { target: { value: "supersecret" } });

  fireEvent.click(
    screen.getByRole("button", { name: create.submit })
  );

  await waitFor(() => {
    expect(createOrganizationUser).toHaveBeenCalledTimes(1);
  });

  return vi.mocked(createOrganizationUser).mock.calls[0][0];
}

describe("CreateOrganizationUserDialog", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the create user trigger button", () => {
    const { container } = render(
      <Providers>
        <CreateOrganizationUserDialog
          organizationId="org-1"
          activeWorkspaceId={null}
        />
      </Providers>
    );

    expect(
      screen.getByRole("button", { name: create.button })
    ).toBeInTheDocument();
    expect(container).not.toBeEmptyDOMElement();
  });

  it("submits the form including the active workspace id by default", async () => {
    vi.mocked(createOrganizationUser).mockResolvedValue({
      user: createdUser,
      member: createdMember,
      workspaceMember: createdWorkspaceMember,
    });

    openDialog("3f2504e0-4f89-41d3-9a0c-0305e82c3301");
    const payload = await fillAndSubmit();

    expect(payload).toEqual({
      name: "مریم احمدی",
      firstName: "مریم",
      lastName: "احمدی",
      email: "maryam@example.com",
      password: "supersecret",
      workspaceId: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    });
  });

  it("omits the workspace id when the join-workspace switch is turned off", async () => {
    vi.mocked(createOrganizationUser).mockResolvedValue({
      user: createdUser,
      member: createdMember,
      workspaceMember: null,
    });

    openDialog("3f2504e0-4f89-41d3-9a0c-0305e82c3301");

    const joinSwitch = await screen.findByRole("switch", {
      name: create.joinWorkspace.label,
    });
    fireEvent.click(joinSwitch);

    const payload = await fillAndSubmit();

    expect(payload).toEqual({
      name: "مریم احمدی",
      firstName: "مریم",
      lastName: "احمدی",
      email: "maryam@example.com",
      password: "supersecret",
    });
  });

  it("hides the join-workspace switch without an active workspace", async () => {
    openDialog(null);

    await screen.findByPlaceholderText(create.fields.firstName.placeholder);

    expect(
      screen.queryByRole("switch", { name: create.joinWorkspace.label })
    ).not.toBeInTheDocument();
  });

  it("shows validation errors instead of submitting an empty form", async () => {
    openDialog(null);

    const firstNameInput = await screen.findByPlaceholderText(
      create.fields.firstName.placeholder
    );

    fireEvent.click(
      screen.getByRole("button", { name: create.submit })
    );

    await waitFor(() => {
      expect(screen.getByText(create.messages.firstNameRequired)).toBeInTheDocument();
    });
    expect(createOrganizationUser).not.toHaveBeenCalled();
    expect(firstNameInput).toBeInTheDocument();
  });
});
