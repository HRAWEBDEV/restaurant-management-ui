import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fa from "@/internalization/dictionaries/auth/fa.json";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { AuthBroadcastProvider } from "@/services/AuthBroadcastProvider";

const { signInWithEmail, getSignInErrorStatus } = vi.hoisted(() => ({
  signInWithEmail: vi.fn(),
  getSignInErrorStatus: vi.fn(),
}));

vi.mock("@/app/[lang]/(auth)/services/sign-in-service", () => ({
  signInWithEmail,
  getSignInErrorStatus,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

import { LoginForm } from "../LoginForm";

afterEach(cleanup);

function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <AuthBroadcastProvider>
          <LoginForm dictionary={fa.signIn} />
        </AuthBroadcastProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );
}

function fillForm() {
  fireEvent.change(screen.getByLabelText(fa.signIn.email.label), {
    target: { value: "jane@example.com" },
  });
  fireEvent.change(screen.getByLabelText(fa.signIn.password.label), {
    target: { value: "supersecret" },
  });
}

test("renders sign-in form with dictionary strings", () => {
  renderForm();

  expect(screen.getByRole("heading", { name: fa.signIn.title })).toBeDefined();
  expect(screen.getByLabelText(fa.signIn.email.label)).toBeDefined();
  expect(screen.getByLabelText(fa.signIn.password.label)).toBeDefined();
  expect(screen.getByRole("button", { name: fa.signIn.submit })).toBeDefined();
  expect(screen.getByText(fa.signIn.signUp.prompt)).toBeDefined();
  expect(
    screen.getByRole("link", { name: fa.signIn.signUp.link })
  ).toHaveAttribute("href", "/fa/sign-up");
});

test("toggles password visibility with the eye button", () => {
  renderForm();

  const password = screen.getByLabelText(
    fa.signIn.password.label
  ) as HTMLInputElement;
  expect(password.type).toBe("password");

  fireEvent.click(
    screen.getByRole("button", { name: fa.signIn.password.show })
  );
  expect(password.type).toBe("text");
  expect(
    screen.getByRole("button", { name: fa.signIn.password.hide })
  ).toBeDefined();

  fireEvent.click(
    screen.getByRole("button", { name: fa.signIn.password.hide })
  );
  expect(password.type).toBe("password");
});

test("submits validated form values to the sign-in service", async () => {
  signInWithEmail.mockResolvedValueOnce({
    redirect: false,
    token: "token-1",
    user: { id: "user-1" },
  });

  renderForm();
  fillForm();
  fireEvent.click(screen.getByRole("button", { name: fa.signIn.submit }));

  await waitFor(() => expect(signInWithEmail).toHaveBeenCalled());
  expect(signInWithEmail.mock.calls[0][0]).toEqual({
    email: "jane@example.com",
    password: "supersecret",
  });
});

test("does not submit an invalid form", async () => {
  renderForm();
  fillForm();
  fireEvent.change(screen.getByLabelText(fa.signIn.email.label), {
    target: { value: "not-an-email" },
  });
  fireEvent.click(screen.getByRole("button", { name: fa.signIn.submit }));

  await waitFor(() =>
    expect(screen.getByText(fa.signIn.email.invalid)).toBeDefined()
  );
  expect(signInWithEmail).not.toHaveBeenCalled();
});
