import "@testing-library/jest-dom/vitest";
import { expect, test, vi, afterEach } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import type { AuthBroadcastMessage } from "@/services/auth-broadcast";

import { useLogout } from "../use-logout";

const { replace, signOut } = vi.hoisted(() => ({
  replace: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/app/[lang]/(auth)/services/sign-in-service", () => ({
  signOut,
}));

type HookProbeProps = {
  broadcast?: boolean;
  onReady: (result: ReturnType<typeof useLogout>) => void;
};

function HookProbe({ broadcast, onReady }: HookProbeProps) {
  const result = useLogout({ broadcast });

  useEffect(() => {
    onReady(result);
  });

  return null;
}

function renderHook(locale: "fa" | "en", { broadcast = true } = {}) {
  signOut.mockResolvedValue({ success: true });

  const resultRef: { current: ReturnType<typeof useLogout> | null } = {
    current: null,
  };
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
          onReady={(result) => (resultRef.current = result)}
        />
      </QueryClientProvider>
    </LocaleProvider>,
  );

  return {
    result: () => resultRef.current,
    logout: async () => {
      expect(resultRef.current).not.toBeNull();
      await act(async () => {
        await resultRef.current?.logout().catch(() => undefined);
      });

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

test("logout exposes pending state while the request is in flight", async () => {
  const { result, unmount } = renderHook("fa");

  let resolveSignOut: (value: { success: boolean }) => void = () => {};
  signOut.mockReturnValue(
    new Promise((resolve) => (resolveSignOut = resolve))
  );

  await act(async () => {
    const pending = result()?.logout();

    await vi.waitFor(() => expect(result()?.isPending).toBe(true));

    resolveSignOut({ success: true });
    await pending;
  });

  await vi.waitFor(() => expect(result()?.isPending).toBe(false));

  unmount();
});

test("logout exposes the error and skips redirect when the request fails", async () => {
  replace.mockClear();
  const { result, messages, queryClient, unmount } = renderHook("fa");

  const failure = new Error("sign-out failed");
  signOut.mockRejectedValue(failure);

  await act(async () => {
    await result()?.logout().catch(() => undefined);
  });

  await vi.waitFor(() => expect(result()?.error).toBe(failure));
  expect(result()?.isPending).toBe(false);
  expect(messages).toHaveLength(0);
  expect(queryClient.getQueryData(["panel", "session"])).toEqual({
    user: "someone",
  });
  expect(replace).not.toHaveBeenCalled();

  unmount();
});
