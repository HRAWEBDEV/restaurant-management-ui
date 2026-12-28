import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

import { AccessDenied } from "../AccessDenied";

function renderAccessDenied({ className }: { className?: string } = {}) {
  return render(
    <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
      <AccessDenied className={className} />
    </DictionaryProvider>,
  );
}

afterEach(cleanup);

describe("AccessDenied", () => {
  test("renders the localized title and description", () => {
    renderAccessDenied();

    expect(screen.getByText(sharedFa.accessDenied.title)).toBeVisible();
    expect(
      screen.getByText(sharedFa.accessDenied.description)
    ).toBeVisible();
  });

  test("fills the page content area by default", () => {
    const { container } = renderAccessDenied();

    const root = container.querySelector('[data-slot="access-denied"]');

    expect(root).toHaveClass("flex-1", "justify-center");
  });

  test("keeps a custom className instead of the default layout classes", () => {
    const { container } = renderAccessDenied({ className: "custom" });

    const root = container.querySelector('[data-slot="access-denied"]');

    expect(root).toHaveClass("custom");
    expect(root).not.toHaveClass("justify-center");
  });
});
