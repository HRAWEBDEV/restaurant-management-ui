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
import { DictionaryProvider } from "@/services/DictionaryProvider";

import { UserContext } from "@/app/[lang]/(panel)/services/user-context";
import type { PanelUser } from "../../services/user-service";

vi.mock("../../services/user-service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../services/user-service")>();

  return {
    ...actual,
    updateUserInfo: vi.fn(),
    updateUserImage: vi.fn(),
  };
});

import { updateUserImage, updateUserInfo } from "../../services/user-service";
import { UserForm } from "../UserForm";

vi.mocked(updateUserInfo).mockResolvedValue({ user: null });
vi.mocked(updateUserImage).mockResolvedValue({ user: null });

const testUser: PanelUser = {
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

const dictionary = sharedFa.user;

function Providers({ user, children }: { user: PanelUser | null; children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <DictionaryProvider
        meta={metaFa}
        shared={sharedFa}
        settings={settingsFa}
  shortcuts={shortcutsFa}
      >
        <UserContext.Provider
          value={{
            user,
            isLoading: false,
            isFetching: false,
            isError: false,
            isSuccess: true,
          }}
        >
          {children}
        </UserContext.Provider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

function getInput(container: HTMLElement, name: string): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(
    `input[name="${name}"]`
  );

  if (!input) {
    throw new Error(`input ${name} not found`);
  }

  return input;
}

describe("UserForm", () => {
  afterEach(cleanup);

  it("renders the profile fields prefilled with the signed in user", () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm />
      </Providers>
    );

    expect(getInput(container, "firstName")).toHaveValue(testUser.firstName);
    expect(getInput(container, "lastName")).toHaveValue(testUser.lastName);
    expect(getInput(container, "username")).toHaveValue(testUser.username);

    const emailInput = screen.getByLabelText(dictionary.fields.email.label);

    expect(emailInput).toHaveValue(testUser.email);
    expect(emailInput).toBeDisabled();
  });

  it("keeps the save button disabled until the profile is changed", async () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm />
      </Providers>
    );

    const saveButton = screen.getByRole("button", { name: dictionary.submit });

    expect(saveButton).toBeDisabled();

    fireEvent.change(getInput(container, "firstName"), {
      target: { value: "علی محمد" },
    });

    expect(saveButton).toBeEnabled();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(updateUserInfo).toHaveBeenCalled();
    });
    expect(vi.mocked(updateUserInfo).mock.calls[0][0]).toEqual({
      name: `علی محمد ${testUser.lastName}`,
      firstName: "علی محمد",
      lastName: testUser.lastName,
      username: testUser.username,
    });
  });

  it("omits an empty username from the payload", async () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm />
      </Providers>
    );

    fireEvent.change(getInput(container, "username"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: dictionary.submit }));

    await waitFor(() => {
      expect(updateUserInfo).toHaveBeenCalled();
    });
    expect(vi.mocked(updateUserInfo).mock.calls[0][0]).toEqual({
      name: `${testUser.firstName} ${testUser.lastName}`,
      firstName: testUser.firstName,
      lastName: testUser.lastName,
    });
  });

  it("does not call the update action when the form is invalid", async () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm />
      </Providers>
    );

    fireEvent.change(getInput(container, "firstName"), {
      target: { value: "" },
    });

    const saveButton = screen.getByRole("button", { name: dictionary.submit });

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.messages.firstNameRequired)
      ).toBeInTheDocument();
    });
    expect(updateUserInfo).not.toHaveBeenCalled();
  });

  it("uploads a selected image through the update image action", async () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm />
      </Providers>
    );

    const fileInput = container.querySelector<HTMLInputElement>(
      'input[type="file"]'
    );

    expect(fileInput).not.toBeNull();

    const file = new File(["image"], "avatar.png", { type: "image/png" });

    Object.defineProperty(fileInput, "files", { value: [file] });
    fireEvent.change(fileInput as HTMLInputElement);

    await waitFor(() => {
      expect(updateUserImage).toHaveBeenCalled();
    });
    expect(vi.mocked(updateUserImage).mock.calls[0][0]).toEqual({ image: file });
    expect(updateUserInfo).not.toHaveBeenCalled();
  });

  it("removes the profile image through the update action", async () => {
    render(
      <Providers user={{ ...testUser, image: "static/users/images/a.png" }}>
        <UserForm />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: dictionary.image.remove }));

    const confirmButton = await screen.findByRole("button", {
      name: dictionary.image.removeConfirm.confirm,
    });

    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(updateUserInfo).toHaveBeenCalledWith({ image: null });
    });
  });

  it("disables the remove button when there is no image", () => {
    render(
      <Providers user={testUser}>
        <UserForm />
      </Providers>
    );

    expect(
      screen.getByRole("button", { name: dictionary.image.remove })
    ).toBeDisabled();
  });
});
