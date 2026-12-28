import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { localeNames } from "@/internalization/localications";

import { LanguageRegionForm } from "../LanguageRegionForm";

const { replaceMock, pathnameMock } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  pathnameMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => pathnameMock(),
}));

function renderForm() {
  return render(
    <DictionaryProvider
      activity={activityFa}
      meta={metaFa}
      shared={sharedFa}
      settings={settingsFa}
      shortcuts={shortcutsFa}
    >
      <LocaleProvider locale="fa">
        <LanguageRegionForm />
      </LocaleProvider>
    </DictionaryProvider>,
  );
}

function clearLocaleCookie() {
  document.cookie = "locale=; path=/; max-age=0";
}

describe("LanguageRegionForm", () => {
  afterEach(() => {
    cleanup();
    clearLocaleCookie();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("renders the title, language combobox and region rows", () => {
    vi.useFakeTimers({ now: new Date("2026-12-06T14:30:45") });

    const { unmount } = renderForm();

    expect(
      screen.getByRole("heading", { name: settingsFa.languageRegion.title }),
    ).toBeInTheDocument();

    const combobox = screen.getByRole("combobox");
    expect(combobox).toHaveValue(localeNames.fa.name);

    expect(
      screen.getByText(settingsFa.languageRegion.timeZone.label),
    ).toBeInTheDocument();
    expect(
      screen.getByText(Intl.DateTimeFormat().resolvedOptions().timeZone),
    ).toBeInTheDocument();

    const calendar = "persian";
    const expectedDate = new Intl.DateTimeFormat("fa-IR", {
      calendar,
      dateStyle: "full",
    }).format(new Date("2026-12-06T14:30:45"));
    const expectedTime = new Intl.DateTimeFormat("fa-IR", {
      calendar,
      timeStyle: "short",
    }).format(new Date("2026-12-06T14:30:45"));

    expect(screen.getByText(expectedDate)).toBeInTheDocument();
    expect(screen.getByText(expectedTime)).toBeInTheDocument();

    unmount();
  });

  it("lists every active locale as an option", async () => {
    const { unmount } = renderForm();

    act(() => {
      fireEvent.mouseDown(screen.getByRole("combobox"));
    });

    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveTextContent(localeNames.fa.name);
    expect(options[1]).toHaveTextContent(localeNames.en.name);

    unmount();
  });

  it("switches the locale by selecting an option", async () => {
    pathnameMock.mockReturnValue("/fa/dashboard");

    const { unmount } = renderForm();

    act(() => {
      fireEvent.mouseDown(screen.getByRole("combobox"));
    });

    fireEvent.click(
      await screen.findByRole("option", { name: localeNames.en.name }),
    );

    await waitFor(() =>
      expect(replaceMock).toHaveBeenCalledWith("/en/dashboard"),
    );
    expect(document.cookie).toContain("locale=en");

    unmount();
  });

  it("does not navigate when the selected locale is unchanged", async () => {
    const { unmount } = renderForm();

    act(() => {
      fireEvent.mouseDown(screen.getByRole("combobox"));
    });

    fireEvent.click(
      await screen.findByRole("option", { name: localeNames.fa.name }),
    );

    expect(replaceMock).not.toHaveBeenCalled();

    unmount();
  });
});
