import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import { AuthBroadcastProvider } from "@/services/AuthBroadcastProvider";
import {
  useAuthBroadcast,
  type AuthBroadcastMessage,
} from "@/services/auth-broadcast-context";

import { useLogout } from "../use-logout";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
}));

type LogoutFn = ReturnType<typeof useLogout>["logout"];

function HookProbe({
  onReady,
}: {
  onReady: (logout: LogoutFn) => void;
}) {
  const { logout } = useLogout();

  useEffect(() => {
    onReady(logout);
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
  const logoutRef: { current: LogoutFn | null } = { current: null };
  const messages: AuthBroadcastMessage[] = [];
  const queryClient = new QueryClient();

  queryClient.setQueryData(["panel", "session"], { user: "someone" });

  const { unmount } = render(
    <LocaleProvider locale={locale}>
      <QueryClientProvider client={queryClient}>
        <AuthBroadcastProvider>
          <HookProbe onReady={(logout) => (logoutRef.current = logout)} />
          <BroadcastSpy onMessage={(message) => messages.push(message)} />
        </AuthBroadcastProvider>
      </QueryClientProvider>
    </LocaleProvider>,
  );

  return {
    logout: () => {
      expect(logoutRef.current).not.toBeNull();
      act(() => logoutRef.current?.());
    },
    messages,
    queryClient,
    unmount,
  };
}

test("logout broadcasts the event and redirects to sign-in", () => {
  replace.mockClear();
  const { logout, messages, queryClient, unmount } = renderHook("fa");

  logout();

  expect(messages).toHaveLength(1);
  expect(messages[0].type).toBe("logout");
  expect(messages[0].payload).toEqual({ reason: "manual" });
  expect(queryClient.getQueryData(["panel", "session"])).toBeUndefined();
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  expect(replace).toHaveBeenCalledWith("/fa/sign-in");

  unmount();
});

test("logout redirects using the active locale", () => {
  replace.mockClear();
  const { logout, unmount } = renderHook("en");

  logout();

  expect(replace).toHaveBeenCalledWith("/en/sign-in");

  unmount();
});
