import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { LocaleProvider } from "@/internalization/LocaleProvider";

import { AuthBroadcastProvider } from "../AuthBroadcastProvider";
import type { AuthBroadcastMessage } from "../auth-broadcast";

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

const CHANNEL_NAME = "app-auth";

function renderProvider() {
  signOut.mockResolvedValue({ success: true });

  const queryClient = new QueryClient();

  queryClient.setQueryData(["panel", "session"], { user: "someone" });

  const triggerChannel = new BroadcastChannel(CHANNEL_NAME);
  const spyChannel = new BroadcastChannel(CHANNEL_NAME);
  const spyMessages: AuthBroadcastMessage[] = [];
  spyChannel.onmessage = (event) => spyMessages.push(event.data);

  const { unmount } = render(
    <LocaleProvider locale="fa">
      <QueryClientProvider client={queryClient}>
        <AuthBroadcastProvider>
          <div>content</div>
        </AuthBroadcastProvider>
      </QueryClientProvider>
    </LocaleProvider>,
  );

  const post = async (message: AuthBroadcastMessage) => {
    await act(async () => {
      triggerChannel.postMessage(message);

      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };

  return {
    post,
    spyMessages,
    queryClient,
    unmount: () => {
      triggerChannel.close();
      spyChannel.close();
      unmount();
    },
  };
}

afterEach(cleanup);

test("logout broadcast clears the session and redirects to sign-in without rebroadcasting", async () => {
  replace.mockClear();
  const { post, spyMessages, queryClient, unmount } = renderProvider();

  await post({ type: "logout" });

  expect(replace).toHaveBeenCalledWith("/fa/sign-in");
  expect(queryClient.getQueryData(["panel", "session"])).toBeUndefined();
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  expect(spyMessages).toEqual([{ type: "logout" }]);

  unmount();
});

test("login broadcast redirects to the panel without rebroadcasting", async () => {
  replace.mockClear();
  const { post, spyMessages, unmount } = renderProvider();

  await post({ type: "login" });

  expect(replace).toHaveBeenCalledWith("/fa");
  expect(spyMessages).toEqual([{ type: "login" }]);

  unmount();
});
