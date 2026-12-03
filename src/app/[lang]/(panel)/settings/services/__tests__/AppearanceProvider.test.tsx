import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import {
  APPEARANCE_STORAGE_KEY,
  useAppearance,
  type AppearanceOptions,
} from "../appearance-context";
import { AppearanceProvider } from "../AppearanceProvider";

const fakeOptions = {
  accent: {
    values: ["blue", "green"],
    default: "blue",
    apply: vi.fn(),
  },
};

const options = fakeOptions as unknown as AppearanceOptions;

function Consumer() {
  const { settings, setPreference, resetPreferences } = useAppearance();
  const setPreferenceLoose = setPreference as unknown as (
    key: string,
    value: string,
  ) => void;

  return (
    <div>
      <span data-testid="settings">{JSON.stringify(settings)}</span>
      <button type="button" onClick={() => setPreferenceLoose("accent", "green")}>
        set
      </button>
      <button type="button" onClick={() => resetPreferences()}>
        reset
      </button>
    </div>
  );
}

function renderProvider(storedValue?: string) {
  if (storedValue !== undefined) {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, storedValue);
  }

  return render(
    <AppearanceProvider options={options}>
      <Consumer />
    </AppearanceProvider>,
  );
}

describe("AppearanceProvider", () => {
  afterEach(() => {
    window.localStorage.removeItem(APPEARANCE_STORAGE_KEY);
    fakeOptions.accent.apply.mockClear();
    cleanup();
  });

  it("falls back to registry defaults when nothing is stored", () => {
    const { unmount } = renderProvider();

    expect(screen.getByTestId("settings").textContent).toBe(
      JSON.stringify({ accent: "blue" }),
    );
    unmount();
  });

  it("ignores malformed stored values", () => {
    const { unmount } = renderProvider("{not-json");

    expect(screen.getByTestId("settings").textContent).toBe(
      JSON.stringify({ accent: "blue" }),
    );
    unmount();
  });

  it("hydrates stored values that the registry accepts", () => {
    const { unmount } = renderProvider('{"accent":"green"}');

    expect(screen.getByTestId("settings").textContent).toBe(
      JSON.stringify({ accent: "green" }),
    );
    expect(fakeOptions.accent.apply).toHaveBeenCalledWith("green");
    unmount();
  });

  it("drops stored values that are unknown keys or outside the allowed values", () => {
    const { unmount } = renderProvider(
      '{"accent":"pink","bogus":1,"theme":"dark"}',
    );

    expect(screen.getByTestId("settings").textContent).toBe(
      JSON.stringify({ accent: "blue" }),
    );
    expect(fakeOptions.accent.apply).toHaveBeenCalledWith("blue");
    unmount();
  });

  it("persists accepted preferences to localStorage", () => {
    const { unmount } = renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "set" }));

    expect(screen.getByTestId("settings").textContent).toBe(
      JSON.stringify({ accent: "green" }),
    );
    expect(window.localStorage.getItem(APPEARANCE_STORAGE_KEY)).toBe(
      JSON.stringify({ accent: "green" }),
    );
    unmount();
  });

  it("resets stored preferences back to the registry defaults", () => {
    const { unmount } = renderProvider('{"accent":"green"}');

    fireEvent.click(screen.getByRole("button", { name: "reset" }));

    expect(screen.getByTestId("settings").textContent).toBe(
      JSON.stringify({ accent: "blue" }),
    );
    expect(window.localStorage.getItem(APPEARANCE_STORAGE_KEY)).toBe(
      JSON.stringify({ accent: "blue" }),
    );
    unmount();
  });
});
