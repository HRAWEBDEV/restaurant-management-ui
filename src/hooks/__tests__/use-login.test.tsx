import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { useEffect } from "react";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import { AuthBroadcastProvider } from "@/services/AuthBroadcastProvider";
import {
  useAuthBroadcast,
  type AuthBroadcastMessage,
} from "@/services/auth-broadcast-context";

import { useLogin } from "../use-login";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
}));

const USER = {
  id: "user-1",
  name: "Test User",
  email: "test@example.com",
  emailVerified: true,
  image: null,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  username: null,
  displayUsername: null,
  firstName: "Test",
  lastName: "User",
};

type LoginFn = ReturnType<typeof useLogin>["login"];

function HookProbe({
  onReady,
}: {
  onReady: (login: LoginFn) => void;
}) {
  const { login } = useLogin();

  useEffect(() => {
    onReady(login);
  });

  return null;
}

function BroadcastSpy({
  onMessage,
}: {
  onMessage: (message: AuthBroadcastMessage) => void;
}) {
  const { subscribe } = useAuthBroadcast();

  useEffect(() => subscribe(onMessage), [subscribe, onMessage]);

  return null;
}

function renderHook(locale: "fa" | "en") {
  const loginRef: { current: LoginFn | null } = { current: null };
  const messages: AuthBroadcastMessage[] = [];

  const { unmount } = render(
    <LocaleProvider locale={locale}>
      <AuthBroadcastProvider>
        <HookProbe onReady={(login) => (loginRef.current = login)} />
        <BroadcastSpy onMessage={(message) => messages.push(message)} />
      </AuthBroadcastProvider>
    </LocaleProvider>,
  );

  return {
    login: (user: typeof USER) => {
      expect(loginRef.current).not.toBeNull();
      act(() => loginRef.current?.(user));
    },
    messages,
    unmount,
  };
}

test("login broadcasts the user and redirects to the panel", () => {
  replace.mockClear();
  const { login, messages, unmount } = renderHook("fa");

  login(USER);

  expect(messages).toHaveLength(1);
  expect(messages[0].type).toBe("login");
  expect(messages[0].payload).toEqual(USER);
  expect(replace).toHaveBeenCalledWith("/fa");

  unmount();
});

test("login redirects using the active locale", () => {
  replace.mockClear();
  const { login, unmount } = renderHook("en");

  login(USER);

  expect(replace).toHaveBeenCalledWith("/en");

  unmount();
});
