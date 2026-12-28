import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, within } from "@testing-library/react";

import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { ShortcutsProvider } from "@/services/shortcuts/ShortcutsProvider";
import { SHORTCUTS_STORAGE_KEY } from "@/services/shortcuts/shortcuts-context";

import { ShortcutsForm } from "../ShortcutsForm";

function renderForm() {
  return render(
    <ShortcutsProvider>
      <DictionaryProvider
      activity={activityFa}
        meta={metaFa}
        shared={sharedFa}
        settings={settingsFa}
        shortcuts={shortcutsFa}
      >
        <ShortcutsForm />
      </DictionaryProvider>
    </ShortcutsProvider>,
  );
}

function resetStorage() {
  window.localStorage.removeItem(SHORTCUTS_STORAGE_KEY);
}

describe("ShortcutsForm", () => {
  afterEach(() => {
    resetStorage();
    cleanup();
  });

  it("renders the title, a section per group and a row per shortcut", () => {
    const { container } = renderForm();

    const scope = within(container);

    expect(
      scope.getByRole("heading", { name: shortcutsFa.title }),
    ).toBeInTheDocument();

    for (const group of Object.values(shortcutsFa.groups)) {
      expect(
        scope.getByRole("heading", { name: group }),
      ).toBeInTheDocument();
    }

    for (const label of Object.values(shortcutsFa.actions)) {
      expect(scope.getByText(label)).toBeInTheDocument();
    }
  });

  it("shows one formatted binding per shortcut", () => {
    const { container } = renderForm();

    const bindings = Array.from(container.querySelectorAll("kbd"));

    expect(bindings).toHaveLength(Object.keys(shortcutsFa.actions).length);

    for (const binding of bindings) {
      expect(binding.textContent).not.toBe("");
    }
  });

  it("persists a rebinding to localStorage through the provider", () => {
    const { container } = renderForm();

    const row = within(container).getByText(
      shortcutsFa.actions["nav.tables"],
    ).closest("div");

    expect(row).not.toBeNull();

    fireEvent.click(
      within(row as HTMLElement).getByRole("button", {
        name: shortcutsFa.recorder.change,
      }),
    );

    expect(within(row as HTMLElement).getByText(shortcutsFa.recorder.recording))
      .toBeInTheDocument();

    fireEvent.keyDown(document.body, {
      key: "N",
      code: "KeyN",
      ctrlKey: true,
      bubbles: true,
    });

    const stored = JSON.parse(
      window.localStorage.getItem(SHORTCUTS_STORAGE_KEY) ?? "null",
    );

    expect(stored).toEqual({ "nav.tables": "Mod+N" });
  });

  it("filters sections by the category search", () => {
    const { container } = renderForm();

    const scope = within(container);
    fireEvent.change(scope.getByPlaceholderText(shortcutsFa.search.group), {
      target: { value: shortcutsFa.groups.general },
    });

    expect(
      scope.getByRole("heading", { name: shortcutsFa.groups.general }),
    ).toBeInTheDocument();
    expect(
      scope.queryByRole("heading", { name: shortcutsFa.groups.navigation }),
    ).not.toBeInTheDocument();
  });

  it("filters rows by the shortcut search and shows the empty state when nothing matches", () => {
    const { container } = renderForm();

    const scope = within(container);
    const itemInput = scope.getByPlaceholderText(shortcutsFa.search.item);

    fireEvent.change(itemInput, {
      target: { value: shortcutsFa.actions["nav.tables"] },
    });

    expect(scope.getByText(shortcutsFa.actions["nav.tables"])).toBeInTheDocument();
    expect(
      scope.queryByText(shortcutsFa.actions["sidebar.toggle"]),
    ).not.toBeInTheDocument();

    fireEvent.change(itemInput, { target: { value: "no-match" } });

    expect(scope.getByText(shortcutsFa.search.empty)).toBeInTheDocument();
  });

  it("highlights the matched part of a searched shortcut label", () => {
    const { container } = renderForm();

    const scope = within(container);
    const itemInput = scope.getByPlaceholderText(shortcutsFa.search.item);
    const partialQuery = shortcutsFa.actions["nav.tables"].slice(0, 4);

    fireEvent.change(itemInput, { target: { value: partialQuery } });

    const marks = Array.from(container.querySelectorAll("mark"));

    expect(marks.length).toBeGreaterThan(0);
    expect(
      marks.some((mark) => mark.textContent?.includes(partialQuery)),
    ).toBe(true);
  });

  it("renders the NoResults empty state with the searched text", () => {
    const { container } = renderForm();

    const scope = within(container);
    fireEvent.change(scope.getByPlaceholderText(shortcutsFa.search.group), {
      target: { value: "no-match" },
    });

    expect(
      scope.getByText(shortcutsFa.search.empty),
    ).toBeInTheDocument();
    expect(scope.getByText("no-match")).toBeInTheDocument();
  });
});
