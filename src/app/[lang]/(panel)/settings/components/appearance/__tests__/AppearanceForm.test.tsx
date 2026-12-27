import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/components/ui/theme-provider";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { AppearanceProvider } from "../../../services/AppearanceProvider";
import {
  APPEARANCE_OPTIONS,
  APPEARANCE_STORAGE_KEY,
} from "../../../services/appearance-context";

import { AppearanceForm } from "../AppearanceForm";

const themeStorageKey = "theme";

function renderForm(defaultTheme: "light" | "dark" | "system" = "light") {
  return render(
    <DictionaryProvider meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
      <AppearanceProvider>
        <ThemeProvider
          attribute="class"
          defaultTheme={defaultTheme}
          enableSystem
          disableTransitionOnChange
        >
          <AppearanceForm />
        </ThemeProvider>
      </AppearanceProvider>
    </DictionaryProvider>,
  );
}

function resetStorage() {
  window.localStorage.removeItem(themeStorageKey);
  window.localStorage.removeItem(APPEARANCE_STORAGE_KEY);
  document.documentElement.classList.remove("light", "dark");
  delete document.documentElement.dataset.richHeader;
  delete document.documentElement.dataset.contrastMode;
  delete document.documentElement.dataset.accent;
}

function getStoredAppearanceSettings(): Record<string, string> {
  return JSON.parse(window.localStorage.getItem(APPEARANCE_STORAGE_KEY) ?? "{}");
}

describe("AppearanceForm", () => {
  afterEach(() => {
    resetStorage();
    cleanup();
  });

  it("renders a title, a tab for every theme option and the toggle switches", () => {
    const { unmount } = renderForm();

    expect(
      screen.getByRole("heading", { name: sharedFa.appearance.title }),
    ).toBeInTheDocument();

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs[0].textContent).toContain(sharedFa.appearance.options.light);
    expect(tabs[1].textContent).toContain(sharedFa.appearance.options.dark);
    expect(tabs[2].textContent).toContain(sharedFa.appearance.options.system);

    expect(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.richHeader.label,
      }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.contrastMode.label,
      }),
    ).not.toBeChecked();
    unmount();
  });

  it("marks the active theme tab as selected", () => {
    const { unmount } = renderForm("dark");

    expect(
      screen.getByRole("tab", { name: sharedFa.appearance.options.dark }),
    ).toHaveAttribute("data-active");
    expect(
      screen.getByRole("tab", { name: sharedFa.appearance.options.light }),
    ).not.toHaveAttribute("data-active");
    unmount();
  });

  it("switches the theme through the tabs", () => {
    const { unmount } = renderForm("light");

    fireEvent.click(
      screen.getByRole("tab", { name: sharedFa.appearance.options.dark }),
    );

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(themeStorageKey)).toBe("dark");
    expect(
      screen.getByRole("tab", { name: sharedFa.appearance.options.dark }),
    ).toHaveAttribute("data-active");
    unmount();
  });

  it("renders the accent swatches with the default palette pressed", () => {
    const { unmount } = renderForm();

    for (const value of APPEARANCE_OPTIONS.accent.values) {
      expect(
        screen.getByRole("button", {
          name: sharedFa.appearance.options.accent[value],
        }),
      ).toBeInTheDocument();
    }

    expect(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.sky,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.purple,
      }),
    ).toHaveAttribute("aria-pressed", "false");
    unmount();
  });

  it("marks the stored accent palette as pressed", () => {
    window.localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({ accent: "green" }),
    );

    const { unmount } = renderForm();

    expect(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.green,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.accent).toBe("green");
    unmount();
  });

  it("marks a stored shadcn palette accent as pressed", () => {
    window.localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({ accent: "orange" }),
    );

    const { unmount } = renderForm();

    expect(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.orange,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.accent).toBe("orange");
    unmount();
  });

  it("stores a selected shadcn palette accent", () => {
    const { unmount } = renderForm();

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.blue,
      }),
    );

    expect(document.documentElement.dataset.accent).toBe("blue");
    expect(getStoredAppearanceSettings()).toEqual({
      accent: "blue",
      richHeader: "off",
      contrastMode: "off",
    });
    expect(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.blue,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.sky,
      }),
    ).toHaveAttribute("aria-pressed", "false");
    unmount();
  });

  it("stores the selected accent palette", () => {
    const { unmount } = renderForm();

    fireEvent.click(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.purple,
      }),
    );

    expect(document.documentElement.dataset.accent).toBe("purple");
    expect(getStoredAppearanceSettings()).toEqual({
      accent: "purple",
      richHeader: "off",
      contrastMode: "off",
    });
    expect(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.purple,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", {
        name: sharedFa.appearance.options.accent.sky,
      }),
    ).toHaveAttribute("aria-pressed", "false");
    unmount();
  });

  it("stores rich header as on when the switch is turned on", () => {
    const { unmount } = renderForm();

    fireEvent.click(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.richHeader.label,
      }),
    );

    expect(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.richHeader.label,
      }),
    ).toBeChecked();
    expect(document.documentElement.dataset.richHeader).toBe("on");
    expect(getStoredAppearanceSettings()).toEqual({
      accent: "sky",
      richHeader: "on",
      contrastMode: "off",
    });
    unmount();
  });

  it("stores rich header as off when the switch is turned off", () => {
    window.localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({ richHeader: "on" }),
    );

    const { unmount } = renderForm();

    expect(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.richHeader.label,
      }),
    ).toBeChecked();
    expect(document.documentElement.dataset.richHeader).toBe("on");

    fireEvent.click(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.richHeader.label,
      }),
    );

    expect(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.richHeader.label,
      }),
    ).not.toBeChecked();
    expect(document.documentElement.dataset.richHeader).toBe("off");
    expect(getStoredAppearanceSettings()).toEqual({
      accent: "sky",
      richHeader: "off",
      contrastMode: "off",
    });
    unmount();
  });

  it("stores contrast mode as on when the switch is turned on", () => {
    const { unmount } = renderForm();

    fireEvent.click(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.contrastMode.label,
      }),
    );

    expect(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.contrastMode.label,
      }),
    ).toBeChecked();
    expect(document.documentElement.dataset.contrastMode).toBe("on");
    expect(getStoredAppearanceSettings()).toEqual({
      accent: "sky",
      richHeader: "off",
      contrastMode: "on",
    });
    unmount();
  });

  it("stores contrast mode as off when the switch is turned off", () => {
    window.localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({ contrastMode: "on" }),
    );

    const { unmount } = renderForm();

    expect(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.contrastMode.label,
      }),
    ).toBeChecked();
    expect(document.documentElement.dataset.contrastMode).toBe("on");

    fireEvent.click(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.contrastMode.label,
      }),
    );

    expect(
      screen.getByRole("switch", {
        name: sharedFa.appearance.options.contrastMode.label,
      }),
    ).not.toBeChecked();
    expect(document.documentElement.dataset.contrastMode).toBe("off");
    expect(getStoredAppearanceSettings()).toEqual({
      accent: "sky",
      richHeader: "off",
      contrastMode: "off",
    });
    unmount();
  });
});
