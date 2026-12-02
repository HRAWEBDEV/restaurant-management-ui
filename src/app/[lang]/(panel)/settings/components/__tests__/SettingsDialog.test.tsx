import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

import { SettingsProvider } from "../../services/SettingsProvider";
import { useSettings } from "../../services/settings-context";

function OpenButton() {
  const { open } = useSettings();

  return (
    <button type="button" onClick={() => open("user")}>
      open
    </button>
  );
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <DictionaryProvider meta={metaFa} shared={sharedFa} settings={settingsFa}>
      <SettingsProvider>{children}</SettingsProvider>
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
      expect(list.childNodes).toHaveLength(1);
    }

    expect(screen.getAllByRole("button", {
      name: settingsFa.panels.user,
    })).toHaveLength(2);
    expect(
      screen
        .getAllByRole("button", { name: settingsFa.panels.user })
        .every((button) => button.getAttribute("data-active") !== null)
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
});
