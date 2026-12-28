import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import fa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import {
  LocaleContext,
  type LocaleContextValue,
} from "@/internalization/locale-context";
import { localeNames } from "@/internalization/localications";

import { ConfirmLogoutAlert } from "../ConfirmLogoutAlert";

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

const labels = fa.logoutConfirm;

const localeContextValue: LocaleContextValue = {
  locale: "fa",
  ...localeNames.fa,
  userLocaleTimeZone: "Asia/Tehran",
};

function Providers({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={fa} settings={settingsFa}
  shortcuts={shortcutsFa}>
        <LocaleContext.Provider value={localeContextValue}>
          {children}
        </LocaleContext.Provider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

function renderAlert(open = true, onOpenChange = vi.fn()) {
  return render(
    <Providers>
      <ConfirmLogoutAlert open={open} onOpenChange={onOpenChange} />
    </Providers>
  );
}

afterEach(cleanup);

test("renders the confirmation message with destructive confirm and cancel actions", () => {
  const { getByRole, unmount } = renderAlert();

  expect(getByRole("alertdialog")).toBeInTheDocument();
  expect(
    getByRole("heading", { name: labels.title })
  ).toBeInTheDocument();
  expect(getByRole("alertdialog")).toHaveTextContent(labels.description);
  expect(getByRole("button", { name: labels.cancel })).toBeInTheDocument();

  const confirm = getByRole("button", { name: labels.confirm });
  expect(confirm).toBeInTheDocument();
  expect(confirm.className).toContain("bg-destructive");

  unmount();
});

test("confirm invokes the logout flow through the mutation", async () => {
  signOut.mockResolvedValue({ success: true });
  const onOpenChange = vi.fn();
  const { getByRole, unmount } = renderAlert(true, onOpenChange);

  await act(async () => {
    fireEvent.click(getByRole("button", { name: labels.confirm }));
  });

  expect(signOut).toHaveBeenCalledTimes(1);
  expect(replace).toHaveBeenCalledWith("/fa/sign-in");
  expect(onOpenChange).toHaveBeenCalledWith(false);

  unmount();
});

test("cancel closes the dialog without signing out", async () => {
  const onOpenChange = vi.fn();
  const { getByRole, unmount } = renderAlert(true, onOpenChange);

  await act(async () => {
    fireEvent.click(getByRole("button", { name: labels.cancel }));
  });

  expect(signOut).not.toHaveBeenCalled();
  expect(onOpenChange).toHaveBeenCalledWith(false);

  unmount();
});

test("keeps the dialog open and disables actions while the request is pending", async () => {
  let resolveSignOut: (value: { success: boolean }) => void = () => {};
  signOut.mockReturnValue(
    new Promise((resolve) => {
      resolveSignOut = resolve;
    })
  );
  const onOpenChange = vi.fn();
  const { getByRole, unmount } = renderAlert(true, onOpenChange);

  const confirm = getByRole("button", { name: labels.confirm });
  const cancel = getByRole("button", { name: labels.cancel });

  await act(async () => {
    fireEvent.click(confirm);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(confirm).toBeDisabled();
  expect(cancel).toBeDisabled();
  expect(onOpenChange).not.toHaveBeenCalledWith(false);

  await act(async () => {
    resolveSignOut({ success: true });
  });

  expect(replace).toHaveBeenCalledWith("/fa/sign-in");
  expect(onOpenChange).toHaveBeenCalledWith(false);

  unmount();
});
