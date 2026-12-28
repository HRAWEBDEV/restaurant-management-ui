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

import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";

import type { PanelOrganization } from "../../services/organization-service";

vi.mock("../../services/organization-service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../services/organization-service")>();

  return {
    ...actual,
    getOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    updateOrganizationLogo: vi.fn(),
  };
});

import {
  getOrganization,
  updateOrganization,
  updateOrganizationLogo,
} from "../../services/organization-service";
import { OrganizationForm } from "../OrganizationForm";

vi.mocked(getOrganization).mockResolvedValue({
  organization: null,
  membership: null,
});
vi.mocked(updateOrganization).mockResolvedValue({ organization: null });
vi.mocked(updateOrganizationLogo).mockResolvedValue({ organization: null });

const testOrganization: PanelOrganization = {
  id: "org-1",
  name: "رستوران مهر",
  slug: "mehr",
  logo: "static/organizations/logos/mehr.png",
  description: "یک رستوران خانوادگی",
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

const dictionary = sharedFa.organization;

type ProvidersProps = {
  organizationRole?: "owner" | "admin" | "member";
  children: React.ReactNode;
};

function Providers({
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
        <PermissionsContext.Provider
          value={createPermissionsContextValue({ organizationRole })}
        >
          {children}
        </PermissionsContext.Provider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

function setupProviders(
  organization: PanelOrganization,
  role: "owner" | "admin" | "member" = "owner",
) {
  vi.mocked(getOrganization).mockResolvedValue({
    organization,
    membership: { ...testMembership, role },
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

describe("OrganizationForm", () => {
  afterEach(cleanup);

  it("renders the organization fields prefilled with the active organization", async () => {
    setupProviders(testOrganization);

    const { container } = render(
      <Providers>
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    expect(getInput(container, "description", "textarea")).toHaveValue(
      testOrganization.description
    );

    const slugInput = screen.getByLabelText(dictionary.fields.slug.label);

    expect(slugInput).toHaveValue(testOrganization.slug);
    expect(slugInput).toBeDisabled();

    const roleInput = screen.getByLabelText(dictionary.fields.role.label);

    expect(roleInput).toHaveValue(dictionary.roles.owner);
    expect(roleInput).toBeDisabled();
  });

  it("keeps the save button disabled until the details are changed", async () => {
    setupProviders(testOrganization);

    const { container } = render(
      <Providers>
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    const saveButton = screen.getByRole("button", { name: dictionary.submit });

    expect(saveButton).toBeDisabled();

    fireEvent.change(getInput(container, "name"), {
      target: { value: "رستوران آفتاب" },
    });

    expect(saveButton).toBeEnabled();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(updateOrganization).toHaveBeenCalledWith("org-1", {
        name: "رستوران آفتاب",
        description: testOrganization.description,
      });
    });
  });

  it("sends a cleared description as null", async () => {
    setupProviders(testOrganization);

    const { container } = render(
      <Providers>
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    fireEvent.change(getInput(container, "description", "textarea"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: dictionary.submit }));

    await waitFor(() => {
      expect(updateOrganization).toHaveBeenCalledWith("org-1", {
        name: testOrganization.name,
        description: null,
      });
    });
  });

  it("does not call the update action when the name is missing", async () => {
    setupProviders(testOrganization);

    const { container } = render(
      <Providers>
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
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
    expect(updateOrganization).not.toHaveBeenCalled();
  });

  it("uploads a selected logo through the update logo action", async () => {
    setupProviders(testOrganization);

    const { container } = render(
      <Providers>
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    const fileInput = container.querySelector<HTMLInputElement>(
      'input[type="file"]'
    );

    expect(fileInput).not.toBeNull();

    const file = new File(["image"], "logo.png", { type: "image/png" });

    Object.defineProperty(fileInput, "files", { value: [file] });
    fireEvent.change(fileInput as HTMLInputElement);

    await waitFor(() => {
      expect(updateOrganizationLogo).toHaveBeenCalledWith("org-1", {
        logo: file,
      });
    });
    expect(updateOrganization).not.toHaveBeenCalled();
  });

  it("removes the logo through the update action", async () => {
    setupProviders(testOrganization);

    const { container } = render(
      <Providers>
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    fireEvent.click(
      screen.getByRole("button", { name: dictionary.logo.remove })
    );

    const confirmButton = await screen.findByRole("button", {
      name: dictionary.logo.removeConfirm.confirm,
    });

    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(updateOrganization).toHaveBeenCalledWith("org-1", { logo: null });
    });
  });

  it("disables the remove logo button when there is no logo", async () => {
    setupProviders({ ...testOrganization, logo: null });

    const { container } = render(
      <Providers>
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    expect(
      screen.getByRole("button", { name: dictionary.logo.remove })
    ).toBeDisabled();
  });

  it("disables editing for members", async () => {
    vi.mocked(getOrganization).mockResolvedValue({
      organization: testOrganization,
      membership: { ...testMembership, role: "member" },
    });

    const { container } = render(
      <Providers organizationRole="member">
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    expect(getInput(container, "name")).toBeDisabled();
    expect(getInput(container, "description", "textarea")).toBeDisabled();
    expect(
      screen.getByRole("button", { name: dictionary.submit })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: dictionary.logo.upload })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: dictionary.logo.remove })
    ).toBeDisabled();

    const roleInput = screen.getByLabelText(dictionary.fields.role.label);

    expect(roleInput).toHaveValue(dictionary.roles.member);
    expect(roleInput).toBeDisabled();
    expect(screen.getByText(dictionary.memberHint)).toBeInTheDocument();
  });

  it("follows the fetched membership role instead of the active organization role", async () => {
    setupProviders(testOrganization, "member");

    const { container } = render(
      <Providers organizationRole="owner">
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    expect(getInput(container, "name")).toBeDisabled();
    expect(
      screen.getByRole("button", { name: dictionary.submit })
    ).toBeDisabled();
    expect(screen.getByText(dictionary.memberHint)).toBeInTheDocument();
  });

  it("enables editing when the fetched membership role outranks the active role", async () => {
    setupProviders(testOrganization, "owner");

    const { container } = render(
      <Providers organizationRole="member">
        <OrganizationForm organizationId={testOrganization.id} />
      </Providers>
    );

    await waitFor(() => {
      expect(getInput(container, "name")).toHaveValue(testOrganization.name);
    });

    expect(getInput(container, "name")).toBeEnabled();
    expect(
      screen.getByRole("button", { name: dictionary.logo.upload })
    ).toBeEnabled();
    expect(screen.queryByText(dictionary.memberHint)).not.toBeInTheDocument();
  });

  it("renders nothing without an active organization", () => {
    const { container } = render(
      <Providers>
        <OrganizationForm organizationId={null} />
      </Providers>
    );

    expect(container).toBeEmptyDOMElement();
  });
});
