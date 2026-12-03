import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";

import { UserContext } from "@/app/[lang]/(panel)/services/user-context";
import type { PanelUser } from "../../services/user-service";

vi.mock("../../services/user-service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../services/user-service")>();

  return {
    ...actual,
    updateUserInfo: vi.fn(),
  };
});

import { updateUserInfo } from "../../services/user-service";
import { UserForm } from "../UserForm";

vi.mocked(updateUserInfo).mockResolvedValue({ user: null });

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

const dictionary = settingsFa.user;

function Providers({ user, children }: { user: PanelUser | null; children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return (
    <QueryClientProvider client={queryClient}>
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
    </QueryClientProvider>
  );
}

describe("UserForm", () => {
  afterEach(cleanup);

  it("renders the profile fields prefilled with the signed in user", () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm dictionary={dictionary} />
      </Providers>
    );

    const nameInput = container.querySelector<HTMLInputElement>('input[name="name"]');
    const firstNameInput = container.querySelector<HTMLInputElement>(
      'input[name="firstName"]'
    );
    const lastNameInput = container.querySelector<HTMLInputElement>(
      'input[name="lastName"]'
    );
    const usernameInput = container.querySelector<HTMLInputElement>(
      'input[name="username"]'
    );

    expect(nameInput).toHaveValue(testUser.name);
    expect(firstNameInput).toHaveValue(testUser.firstName);
    expect(lastNameInput).toHaveValue(testUser.lastName);
    expect(usernameInput).toHaveValue(testUser.username);

    const emailInput = screen.getByLabelText(dictionary.fields.email.label);

    expect(emailInput).toHaveValue(testUser.email);
    expect(emailInput).toBeDisabled();
  });

  it("submits the changed profile fields to the update action", async () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm dictionary={dictionary} />
      </Providers>
    );

    const nameInput = container.querySelector<HTMLInputElement>(
      'input[name="name"]'
    ) as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "علی محمدی" } });
    fireEvent.click(screen.getByRole("button", { name: dictionary.submit }));

    await waitFor(() => {
      expect(updateUserInfo).toHaveBeenCalled();
    });
    expect(vi.mocked(updateUserInfo).mock.calls[0][0]).toEqual({
      name: "علی محمدی",
      firstName: testUser.firstName,
      lastName: testUser.lastName,
      username: testUser.username,
    });
  });

  it("omits an empty username from the payload", async () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm dictionary={dictionary} />
      </Providers>
    );

    const usernameInput = container.querySelector<HTMLInputElement>(
      'input[name="username"]'
    ) as HTMLInputElement;

    fireEvent.change(usernameInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: dictionary.submit }));

    await waitFor(() => {
      expect(updateUserInfo).toHaveBeenCalled();
    });
    expect(vi.mocked(updateUserInfo).mock.calls[0][0]).toEqual({
      name: testUser.name,
      firstName: testUser.firstName,
      lastName: testUser.lastName,
    });
  });

  it("does not call the update action when the form is invalid", async () => {
    const { container } = render(
      <Providers user={testUser}>
        <UserForm dictionary={dictionary} />
      </Providers>
    );

    const nameInput = container.querySelector<HTMLInputElement>(
      'input[name="name"]'
    ) as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: dictionary.submit }));

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.messages.nameRequired)
      ).toBeInTheDocument();
    });
    expect(updateUserInfo).not.toHaveBeenCalled();
  });
});
