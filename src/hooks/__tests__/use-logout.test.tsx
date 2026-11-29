import "@testing-library/jest-dom/vitest";
import { expect, test, vi, afterEach } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import type { AuthBroadcastMessage } from "@/services/auth-broadcast";

import { useLogout } from "../use-logout";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
}));

type LogoutFn = ReturnType<typeof useLogout>["logout"];

type HookProbeProps = {
  broadcast?: boolean;
  onReady: (logout: LogoutFn) => void;
};

function HookProbe({ broadcast, onReady }: HookProbeProps) {
  const { logout } = useLogout({ broadcast });

  useEffect(() => {
    onReady(logout);
  });

  return null;
}

function renderHook(locale: "fa" | "en", { broadcast = true } = {}) {
  const logoutRef: { current: LogoutFn | null } = { current: null };
  const messages: AuthBroadcastMessage[] = [];
  const queryClient = new QueryClient();

  queryClient.setQueryData(["panel", "session"], { user: "someone" });

  const externalChannel = new BroadcastChannel("app-auth");
  externalChannel.onmessage = (event) => messages.push(event.data);

  const { unmount } = render(
    <LocaleProvider locale={locale}>
      <QueryClientProvider client={queryClient}>
        <HookProbe
          broadcast={broadcast}
          onReady={(logout) => (logoutRef.current = logout)}
        />
      </QueryClientProvider>
    </LocaleProvider>,
  );

  return {
    logout: async () => {
      expect(logoutRef.current).not.toBeNull();
      act(() => logoutRef.current?.());

      if (broadcast) {
        await vi.waitFor(() =>
          expect(messages).toContainEqual({ type: "logout" })
        );
      } else {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    },
    messages,
    queryClient,
    unmount: () => {
      externalChannel.close();
      unmount();
    },
  };
}

afterEach(cleanup);

test("logout broadcasts the event and redirects to sign-in", async () => {
  replace.mockClear();
  const { logout, messages, queryClient, unmount } = renderHook("fa");

  await logout();

  expect(messages).toEqual([{ type: "logout" }]);
  expect(queryClient.getQueryData(["panel", "session"])).toBeUndefined();
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  expect(replace).toHaveBeenCalledWith("/fa/sign-in");

  unmount();
});

test("logout redirects using the active locale", async () => {
  replace.mockClear();
  const { logout, unmount } = renderHook("en");

  await logout();

  expect(replace).toHaveBeenCalledWith("/en/sign-in");

  unmount();
});

test("logout with broadcast disabled skips the channel event", async () => {
  replace.mockClear();
  const { logout, messages, queryClient, unmount } = renderHook("fa", {
    broadcast: false,
  });

  await logout();

  expect(messages).toHaveLength(0);
  expect(queryClient.getQueryData(["panel", "session"])).toBeUndefined();
  expect(replace).toHaveBeenCalledWith("/fa/sign-in");

  unmount();
});
