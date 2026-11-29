import "@testing-library/jest-dom/vitest";
import { expect, test, vi, afterEach } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { useEffect } from "react";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import type { AuthBroadcastMessage } from "@/services/auth-broadcast";

import { useLogin } from "../use-login";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
}));

type LoginFn = ReturnType<typeof useLogin>["login"];

type HookProbeProps = {
  broadcast?: boolean;
  onReady: (login: LoginFn) => void;
};

function HookProbe({ broadcast, onReady }: HookProbeProps) {
  const { login } = useLogin({ broadcast });

  useEffect(() => {
    onReady(login);
  });

  return null;
}

function renderHook(locale: "fa" | "en", { broadcast = true } = {}) {
  const loginRef: { current: LoginFn | null } = { current: null };
  const messages: AuthBroadcastMessage[] = [];

  const externalChannel = new BroadcastChannel("app-auth");
  externalChannel.onmessage = (event) => messages.push(event.data);

  const { unmount } = render(
    <LocaleProvider locale={locale}>
      <HookProbe
        broadcast={broadcast}
        onReady={(login) => (loginRef.current = login)}
      />
    </LocaleProvider>,
  );

  return {
    login: async () => {
      expect(loginRef.current).not.toBeNull();
      act(() => loginRef.current?.());

      if (broadcast) {
        await vi.waitFor(() =>
          expect(messages).toContainEqual({ type: "login" })
        );
      } else {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    },
    messages,
    unmount: () => {
      externalChannel.close();
      unmount();
    },
  };
}

afterEach(cleanup);

test("login broadcasts the event and redirects to the panel", async () => {
  replace.mockClear();
  const { login, messages, unmount } = renderHook("fa");

  await login();

  expect(messages).toEqual([{ type: "login" }]);
  expect(replace).toHaveBeenCalledWith("/fa");

  unmount();
});

test("login redirects using the active locale", async () => {
  replace.mockClear();
  const { login, unmount } = renderHook("en");

  await login();

  expect(replace).toHaveBeenCalledWith("/en");

  unmount();
});

test("login with broadcast disabled skips the channel event", async () => {
  replace.mockClear();
  const { login, messages, unmount } = renderHook("fa", {
    broadcast: false,
  });

  await login();

  expect(messages).toHaveLength(0);
  expect(replace).toHaveBeenCalledWith("/fa");

  unmount();
});
