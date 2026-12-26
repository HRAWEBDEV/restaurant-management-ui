import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fa from "@/internalization/dictionaries/auth/fa.json";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { AuthBroadcastProvider } from "@/services/AuthBroadcastProvider";

const { createAccount, getSignUpErrorStatus } = vi.hoisted(() => ({
  createAccount: vi.fn(),
  getSignUpErrorStatus: vi.fn(),
}));

vi.mock("@/app/[lang]/(auth)/services/sign-up-service", () => ({
  createAccount,
  getSignUpErrorStatus,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

import { SignUpForm } from "../SignUpForm";

afterEach(cleanup);

function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <AuthBroadcastProvider>
          <SignUpForm dictionary={fa.signUp} />
        </AuthBroadcastProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );
}

function fillAccountTab() {
  fireEvent.change(screen.getByLabelText(fa.signUp.user.firstName.label), {
    target: { value: "Jane" },
  });
  fireEvent.change(screen.getByLabelText(fa.signUp.user.lastName.label), {
    target: { value: "Doe" },
  });
  fireEvent.change(screen.getByLabelText(fa.signUp.user.email.label), {
    target: { value: "jane@example.com" },
  });
  fireEvent.change(screen.getByLabelText(fa.signUp.user.password.label), {
    target: { value: "supersecret" },
  });
}

test("renders the account tab first with the organization tab hidden", () => {
  renderForm();

  expect(screen.getByRole("heading", { name: fa.signUp.title })).toBeDefined();
  expect(
    screen.getByLabelText(fa.signUp.user.firstName.label)
  ).toBeDefined();
  expect(
    screen.getByRole("button", { name: fa.signUp.continue })
  ).toBeDefined();
  expect(
    screen.queryByLabelText(fa.signUp.organization.name.label)
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: fa.signUp.signIn.link })
  ).toHaveAttribute("href", "/fa/sign-in");
});

test("toggles password visibility with the eye button", () => {
  renderForm();

  const password = screen.getByLabelText(
    fa.signUp.user.password.label
  ) as HTMLInputElement;
  expect(password.type).toBe("password");

  fireEvent.click(
    screen.getByRole("button", { name: fa.signUp.user.password.show })
  );
  expect(password.type).toBe("text");

  fireEvent.click(
    screen.getByRole("button", { name: fa.signUp.user.password.hide })
  );
  expect(password.type).toBe("password");
});

test("does not advance to the organization tab with an invalid account tab", async () => {
  renderForm();
  fireEvent.change(screen.getByLabelText(fa.signUp.user.email.label), {
    target: { value: "not-an-email" },
  });

  fireEvent.click(screen.getByRole("button", { name: fa.signUp.continue }));

  await waitFor(() =>
    expect(screen.getByText(fa.signUp.messages.emailInvalid)).toBeDefined()
  );
  expect(
    screen.queryByLabelText(fa.signUp.organization.name.label)
  ).not.toBeInTheDocument();
});

test("collects both tabs and submits validated values to the service", async () => {
  createAccount.mockResolvedValueOnce({
    user: { id: "user-1" },
    organization: { id: "org-1" },
    workspace: { id: "ws-1" },
  });

  renderForm();
  fillAccountTab();
  fireEvent.click(screen.getByRole("button", { name: fa.signUp.continue }));

  const organizationName = await screen.findByLabelText(
    fa.signUp.organization.name.label
  );
  fireEvent.change(organizationName, {
    target: { value: "Bella Vista" },
  });
  fireEvent.change(screen.getByLabelText(fa.signUp.workspace.name.label), {
    target: { value: "Main branch" },
  });
  fireEvent.click(screen.getByRole("button", { name: fa.signUp.submit }));

  await waitFor(() => expect(createAccount).toHaveBeenCalled());
  expect(createAccount.mock.calls[0][0]).toEqual({
    firstName: "Jane",
    lastName: "Doe",
    username: "",
    email: "jane@example.com",
    password: "supersecret",
    organizationName: "Bella Vista",
    organizationDescription: "",
    workspaceName: "Main branch",
    workspaceDescription: "",
    workspaceCurrency: "",
  });
});

test("collects the picked workspace currency and submits it to the service", async () => {
  createAccount.mockResolvedValueOnce({
    user: { id: "user-1" },
    organization: { id: "org-1" },
    workspace: { id: "ws-1" },
  });

  renderForm();
  fillAccountTab();
  fireEvent.click(screen.getByRole("button", { name: fa.signUp.continue }));

  const organizationName = await screen.findByLabelText(
    fa.signUp.organization.name.label
  );
  fireEvent.change(organizationName, {
    target: { value: "Bella Vista" },
  });
  fireEvent.change(screen.getByLabelText(fa.signUp.workspace.name.label), {
    target: { value: "Main branch" },
  });

  // Open the currency combobox, filter it and pick the EUR option ("EUR — یورو").
  const currencyInput = screen.getByLabelText(fa.signUp.workspace.currency.label);
  fireEvent.mouseDown(currencyInput);
  fireEvent.change(currencyInput, { target: { value: "EUR" } });
  fireEvent.click(
    await screen.findByRole("option", { name: "EUR — یورو" })
  );

  fireEvent.click(screen.getByRole("button", { name: fa.signUp.submit }));

  await waitFor(() => expect(createAccount).toHaveBeenCalled());
  expect(createAccount.mock.calls[0][0].workspaceCurrency).toBe("EUR");
});

test("returns to the account tab with the back button", async () => {
  renderForm();
  fillAccountTab();
  fireEvent.click(screen.getByRole("button", { name: fa.signUp.continue }));

  fireEvent.click(
    await screen.findByRole("button", { name: fa.signUp.back })
  );

  expect(
    screen.getByLabelText(fa.signUp.user.firstName.label)
  ).toBeDefined();
  expect(
    (screen.getByLabelText(fa.signUp.user.firstName.label) as HTMLInputElement)
      .value
  ).toBe("Jane");
});
