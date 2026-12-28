import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import activityFa from "@/internalization/dictionaries/activity/fa.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { ActivityHistoryButton } from "@/components/activity-history-button";

function renderButton() {
  return render(
    <DictionaryProvider
      activity={activityFa}
      meta={metaFa}
      shared={sharedFa}
      settings={settingsFa}
      shortcuts={shortcutsFa}
    >
      <ActivityHistoryButton onClick={() => vi.fn()} />
    </DictionaryProvider>
  );
}

afterEach(() => {
  cleanup();
});

describe("ActivityHistoryButton", () => {
  it("labels itself with the localized activity open string", () => {
    renderButton();

    expect(screen.getByRole("button")).toHaveAttribute(
      "aria-label",
      activityFa.open
    );
  });

  it("fires onClick", () => {
    const onClick = vi.fn();

    render(
      <DictionaryProvider
        activity={activityFa}
        meta={metaFa}
        shared={sharedFa}
        settings={settingsFa}
        shortcuts={shortcutsFa}
      >
        <ActivityHistoryButton onClick={onClick} />
      </DictionaryProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: activityFa.open }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
