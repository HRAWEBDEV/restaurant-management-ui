import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/components/ui/theme-provider";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

import { AppearanceForm } from "../AppearanceForm";

const storageKey = "theme";

function renderForm(defaultTheme: "light" | "dark" | "system" = "light") {
  return render(
    <DictionaryProvider meta={metaFa} shared={sharedFa} settings={settingsFa}>
      <ThemeProvider
        attribute="class"
        defaultTheme={defaultTheme}
        enableSystem
        disableTransitionOnChange
      >
        <AppearanceForm />
      </ThemeProvider>
    </DictionaryProvider>,
  );
}

function resetThemeState() {
  window.localStorage.removeItem(storageKey);
  document.documentElement.classList.remove("light", "dark");
}

describe("AppearanceForm", () => {
  afterEach(() => {
    resetThemeState();
    cleanup();
  });

  it("renders a title, description and a tab for every theme option", () => {
    const { unmount } = renderForm();

    expect(
      screen.getByRole("heading", { name: sharedFa.appearance.title }),
    ).toBeInTheDocument();

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs[0].textContent).toContain(sharedFa.appearance.options.light);
    expect(tabs[1].textContent).toContain(sharedFa.appearance.options.dark);
    expect(tabs[2].textContent).toContain(sharedFa.appearance.options.system);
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
    expect(window.localStorage.getItem(storageKey)).toBe("dark");
    expect(
      screen.getByRole("tab", { name: sharedFa.appearance.options.dark }),
    ).toHaveAttribute("data-active");
    unmount();
  });
});
