import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

import { UserContext } from "@/app/[lang]/(panel)/services/user-context";
import { AppearanceProvider } from "../../services/AppearanceProvider";
import { SettingsProvider } from "../../services/SettingsProvider";
import {
  SETTINGS_PANELS,
  useSettings,
} from "../../services/settings-context";

function OpenButton() {
  const { open } = useSettings();

  return (
    <button type="button" onClick={() => open("user")}>
      open
    </button>
  );
}

function Providers({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return (
    <DictionaryProvider meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
      <AppearanceProvider>
        <QueryClientProvider client={queryClient}>
          <UserContext.Provider
            value={{
              user: {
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
              },
              isLoading: false,
              isFetching: false,
              isError: false,
              isSuccess: true,
            }}
          >
            <SettingsProvider>{children}</SettingsProvider>
          </UserContext.Provider>
        </QueryClientProvider>
      </AppearanceProvider>
    </DictionaryProvider>
  );
}

describe("SettingsDialog", () => {
  afterEach(cleanup);

  it("stays unmounted while closed", () => {
    render(
      <Providers>
        <OpenButton />
      </Providers>
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders the dialog with the user account nav item when opened", () => {
    render(
      <Providers>
        <OpenButton />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: "open" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const lists = screen.getAllByRole("list");
    expect(lists).toHaveLength(2);

    for (const list of lists) {
      expect(list.tagName).toBe("UL");
      expect(list.childNodes).toHaveLength(SETTINGS_PANELS.length);
    }

    for (const panel of SETTINGS_PANELS) {
      expect(
        screen.getAllByRole("button", { name: settingsFa.panels[panel] })
      ).toHaveLength(2);
    }

    expect(
      screen
        .getAllByRole("button", { name: settingsFa.panels.user })
        .every((button) => button.getAttribute("data-active") !== null)
    ).toBe(true);
  });

  it("switches the active panel through the nav buttons", () => {
    render(
      <Providers>
        <OpenButton />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: "open" }));

    const appearanceButtons = screen.getAllByRole("button", {
      name: settingsFa.panels.appearance,
    });
    fireEvent.click(appearanceButtons[0]);

    expect(
      screen
        .getAllByRole("button", { name: settingsFa.panels.appearance })
        .every((button) => button.getAttribute("data-active") !== null)
    ).toBe(true);
    expect(
      screen
        .getAllByRole("button", { name: settingsFa.panels.user })
        .every((button) => button.getAttribute("data-active") === null)
    ).toBe(true);
  });

  it("closes through the dialog dismiss", () => {
    render(
      <Providers>
        <OpenButton />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: "open" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders the user form inside the user panel", () => {
    render(
      <Providers>
        <OpenButton />
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: "open" }));

    expect(
      screen.getByRole("heading", { name: sharedFa.user.title })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: sharedFa.user.submit })
    ).toBeInTheDocument();
  });
});
