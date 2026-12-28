import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HotkeysProvider } from "@tanstack/react-hotkeys";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/fa",
}));

import { APP_HOTKEYS } from "@/services/shortcuts/app-hotkeys";

import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleProvider } from "@/internalization/LocaleProvider";

import { UserContext } from "@/app/[lang]/(panel)/services/user-context";
import { ActiveWorkspaceContext } from "@/app/[lang]/(panel)/services/active-workspace-context";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";
import { WorkspaceContext } from "@/app/[lang]/(panel)/workspaces/services/workspace-context";
import { AppearanceProvider } from "../AppearanceProvider";
import { SettingsProvider } from "../SettingsProvider";
import { SETTINGS_PANELS, useSettings } from "../settings-context";

function Probe() {
  const { isOpen, activePanel, open, close, setActivePanel } = useSettings();

  return (
    <div>
      <span data-testid="state">
        {JSON.stringify({ isOpen, activePanel })}
      </span>
      {SETTINGS_PANELS.map((panel) => (
        <button key={panel} type="button" onClick={() => open(panel)}>
          open-{panel}
        </button>
      ))}
      <button type="button" onClick={() => close()}>
        close
      </button>
      <button type="button" onClick={() => setActivePanel("advanced")}>
        set-panel
      </button>
    </div>
  );
}

function Providers({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return (
    <HotkeysProvider
      appHotkeys={APP_HOTKEYS}
      defaultOptions={{ platform: "mac" }}
    >
      <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
        <LocaleProvider locale="fa">
        <AppearanceProvider>
          <QueryClientProvider client={queryClient}>
            <UserContext.Provider
              value={{
                user: null,
                isLoading: false,
                isFetching: false,
                isError: false,
                isSuccess: true,
              }}
            >
              <ActiveWorkspaceContext.Provider
                value={{
                  activeOrganization: null,
                  activeWorkspace: null,
                  switchToWorkspace: () => {},
                }}
              >
                <WorkspaceContext.Provider
                  value={{
                    workspaces: null,
                    isLoading: false,
                    isFetching: false,
                    isError: false,
                    isSuccess: true,
                  }}
                >
                  <PermissionsContext.Provider
                    value={createPermissionsContextValue()}
                  >
                    {children}
                  </PermissionsContext.Provider>
                </WorkspaceContext.Provider>
              </ActiveWorkspaceContext.Provider>
            </UserContext.Provider>
          </QueryClientProvider>
        </AppearanceProvider>
        </LocaleProvider>
      </DictionaryProvider>
    </HotkeysProvider>
  );
}

describe("SettingsProvider", () => {
  afterEach(cleanup);

  it("starts closed with no active panel", () => {
    render(
      <Providers>
        <SettingsProvider>
          <Probe />
        </SettingsProvider>
      </Providers>
    );

    expect(JSON.parse(screen.getByTestId("state").textContent ?? "")).toEqual({
      isOpen: false,
      activePanel: null,
    });
  });

  it.each(SETTINGS_PANELS)(
    "opens with the requested panel active (%s)",
    (panel) => {
      render(
        <Providers>
          <SettingsProvider>
            <Probe />
          </SettingsProvider>
        </Providers>
      );

      fireEvent.click(
        screen.getByRole("button", { name: `open-${panel}` })
      );

      expect(JSON.parse(screen.getByTestId("state").textContent ?? "")).toEqual(
        {
          isOpen: true,
          activePanel: panel,
        }
      );
    }
  );

  it("closes while keeping the active panel", () => {
    render(
      <Providers>
        <SettingsProvider>
          <Probe />
        </SettingsProvider>
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: "open-user" }));
    fireEvent.click(
      screen.getByRole("button", { name: "close", hidden: true })
    );

    expect(JSON.parse(screen.getByTestId("state").textContent ?? "")).toEqual({
      isOpen: false,
      activePanel: "user",
    });
  });

  it("changes the active panel without opening", () => {
    render(
      <Providers>
        <SettingsProvider>
          <Probe />
        </SettingsProvider>
      </Providers>
    );

    fireEvent.click(screen.getByRole("button", { name: "set-panel" }));

    expect(JSON.parse(screen.getByTestId("state").textContent ?? "")).toEqual({
      isOpen: false,
      activePanel: "advanced",
    });
  });

  it("throws when useSettings is used outside of a SettingsProvider", () => {
    expect(() => render(<Probe />)).toThrow(
      "`useSettings` was called outside of its provider. Wrap the component in the corresponding `<SettingsProvider>`."
    );
  });
});
