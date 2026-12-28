import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

import activityFa from "@/internalization/dictionaries/activity/fa.json";
import activityEn from "@/internalization/dictionaries/activity/en.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import type { ActivityLog } from "@/services/activity-service";
import { ActivityTimeline } from "../activity-timeline";

function makeRow(overrides: Partial<ActivityLog> = {}): ActivityLog {
  return {
    id: 1,
    organizationId: "0d5b7a3c-2e01-4c2a-9e1f-8f3c1a4e6b7d",
    workspaceId: null,
    actorUserId: null,
    actorLabel: "Hamid",
    source: "api",
    action: "created",
    entityType: "catalog_category",
    entityId: "c1",
    summary: "Hamid created category",
    changes: null,
    metadata: null,
    createdAt: "2026-12-28T10:00:00.000Z",
    ...overrides,
  };
}

function renderTimeline(
  locale: "fa" | "en",
  ui?: Parameters<typeof render>[0]
) {
  // The app's provider retries failures with backoff; the tests assert the
  // settled states, so retries stay off here.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <DictionaryProvider
        activity={locale === "fa" ? activityFa : activityEn}
        meta={metaFa}
        shared={sharedFa}
        settings={settingsFa}
        shortcuts={shortcutsFa}
      >
        <LocaleProvider locale={locale}>{ui}</LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );
}

afterEach(cleanup);

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

describe("ActivityTimeline", () => {
  it("renders composed rows with the actor, diff and relative time", async () => {
    getActivity.mockResolvedValueOnce({
      activity: [
        makeRow({
          action: "updated",
          summary: "Hamid updated category",
          changes: { name: { from: "Drinks", to: "Beverages" } },
        }),
      ],
    });

    const { container } = renderTimeline("en", (
      <ActivityTimeline
        entityType="catalog_category"
        entityId="c1"
        enabled
        entityLabel="category"
        fieldLabels={{ name: "Name" }}
      />
    ));

    await waitFor(() => {
      expect(screen.getByText("Hamid updated the category")).toBeInTheDocument();
    });

    expect(container.querySelector("time")).toHaveTextContent("ago");

    fireEvent.click(screen.getByText(activityEn.changes.toggle));

    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(container).toHaveTextContent("Drinks");
    expect(container).toHaveTextContent("Beverages");
  });

  it("composes localized fa sentences from the structured fields", async () => {
    getActivity.mockResolvedValueOnce({
      activity: [makeRow({ action: "archived", summary: "Hamid archived category" })],
    });

    renderTimeline("fa", (
      <ActivityTimeline
        entityType="catalog_category"
        entityId="c1"
        enabled
        entityLabel="دسته‌بندی"
      />
    ));

    await waitFor(() => {
      expect(
        screen.getByText("«Hamid» دسته‌بندی را بایگانی کرد"),
      ).toBeInTheDocument();
    });
  });

  it("falls back to the engine summary for unknown actions", async () => {
    getActivity.mockResolvedValueOnce({
      activity: [makeRow({ action: "exotic", summary: "Engine summary" })],
    });

    renderTimeline("en", (
      <ActivityTimeline
        entityType="catalog_category"
        entityId="c1"
        enabled
        entityLabel="category"
      />
    ));

    await waitFor(() => {
      expect(screen.getByText("Engine summary")).toBeInTheDocument();
    });
  });

  it("shows the empty state when the feed has no rows", async () => {
    getActivity.mockResolvedValueOnce({ activity: [] });

    renderTimeline("en", (
      <ActivityTimeline
        entityType="catalog_category"
        entityId="c1"
        enabled
        entityLabel="category"
      />
    ));

    await waitFor(() => {
      expect(screen.getByText(activityEn.empty)).toBeInTheDocument();
    });
  });

  it("shows the error state with a working retry", async () => {
    // 401-style failures are never retried (the app's shouldRetryQuery), so
    // the error state is reached deterministically in the test window.
    getActivity.mockRejectedValueOnce(axiosErrorWithStatus(401));
    getActivity.mockResolvedValueOnce({
      activity: [makeRow()],
    });

    renderTimeline("en", (
      <ActivityTimeline
        entityType="catalog_category"
        entityId="c1"
        enabled
        entityLabel="category"
      />
    ));

    await waitFor(() => {
      expect(screen.getByText(activityEn.error)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(activityEn.retry));

    await waitFor(() => {
      expect(
        screen.getByText("Hamid created the category"),
      ).toBeInTheDocument();
    });
  });

  it("loads the next page through the before cursor", async () => {
    // Rows compose their sentence from actorLabel (action + actor), so the
    // uniqueness rides on the actor, not the engine summary.
    const firstPage = Array.from({ length: 20 }, (_, index) =>
      makeRow({ id: 40 - index, actorLabel: `User ${40 - index}` }),
    );

    getActivity
      .mockResolvedValueOnce({ activity: firstPage })
      .mockResolvedValueOnce({
        activity: [makeRow({ id: 19, actorLabel: "User 19" })],
      });

    renderTimeline("en", (
      <ActivityTimeline
        entityType="catalog_category"
        entityId="c1"
        enabled
        entityLabel="category"
      />
    ));

    await waitFor(() => {
      expect(screen.getByText("User 40 created the category")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(activityEn.loadMore));

    await waitFor(() => {
      expect(screen.getByText("User 19 created the category")).toBeInTheDocument();
    });

    expect(getActivity).toHaveBeenLastCalledWith({
      entityType: "catalog_category",
      entityId: "c1",
      before: 21,
      limit: 20,
    });
  });

  it("does not query while disabled", () => {
    renderTimeline("en", (
      <ActivityTimeline
        entityType="catalog_category"
        entityId="c1"
        enabled={false}
        entityLabel="category"
      />
    ));

    expect(getActivity).not.toHaveBeenCalled();
  });
});
