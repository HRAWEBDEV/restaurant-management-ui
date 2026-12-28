import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

import { FullScreenError } from "../FullScreenError";

function renderFullScreenError({ onRetry }: { onRetry?: () => void } = {}) {
  return render(
    <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
      <FullScreenError onRetry={onRetry ?? vi.fn()} />
    </DictionaryProvider>,
  );
}

afterEach(cleanup);

describe("FullScreenError", () => {
  test("renders localized title, description, and retry button", () => {
    renderFullScreenError();

    expect(screen.getByText(sharedFa.fullScreenError.title)).toBeVisible();
    expect(
      screen.getByText(sharedFa.fullScreenError.description),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: sharedFa.fullScreenError.retry }),
    ).toBeVisible();
  });

  test("calls onRetry when the retry button is clicked", () => {
    const onRetry = vi.fn();

    renderFullScreenError({ onRetry });
    fireEvent.click(
      screen.getByRole("button", { name: sharedFa.fullScreenError.retry }),
    );

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
