import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { getActivity } = vi.hoisted(() => ({
  getActivity: vi.fn(),
}));

vi.mock("@/services/activity-service", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/services/activity-service")
  >();

  return {
    ...actual,
    getActivity,
  };
});

import activityEn from "@/internalization/dictionaries/activity/en.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { ActivityDialog } from "../activity-dialog";

function renderDialog(open: boolean) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <DictionaryProvider
        activity={activityEn}
        meta={metaFa}
        shared={sharedFa}
        settings={settingsFa}
        shortcuts={shortcutsFa}
      >
        <LocaleProvider locale="en">
          <ActivityDialog
            open={open}
            onOpenChange={vi.fn()}
            entityType="catalog_category"
            entityId="c1"
            entityLabel="category"
          />
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

afterEach(cleanup);

describe("ActivityDialog", () => {
  it("renders the templated title and the feed while open", async () => {
    getActivity.mockResolvedValue({ activity: [] });

    renderDialog(true);

    expect(screen.getByText("History of category")).toBeInTheDocument();

    await waitFor(() => {
      expect(getActivity).toHaveBeenCalledWith(
        expect.objectContaining({ entityType: "catalog_category", entityId: "c1" }),
      );
    });
  });

  it("renders nothing while closed", () => {
    const { container } = renderDialog(false);

    expect(container).toBeEmptyDOMElement();
    expect(getActivity).not.toHaveBeenCalled();
  });
});
