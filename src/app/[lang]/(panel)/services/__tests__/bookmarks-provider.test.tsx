import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test, vi } from "vitest";
import { useEffect } from "react";
import { act, cleanup, render } from "@testing-library/react";

import { BOOKMARKED_URLS_STORAGE_KEY } from "../../utils/local-bookmarks-manager";
import { BookmarksProvider } from "../BookmarksProvider";
import { useBookmarks, type BookmarksContextValue } from "../bookmarks-context";

function Probe({
  onValue,
}: {
  onValue: (value: BookmarksContextValue) => void;
}) {
  const value = useBookmarks();

  useEffect(() => {
    onValue(value);
  }, [onValue, value]);

  return null;
}

function renderBookmarks() {
  const onValue = vi.fn<(value: BookmarksContextValue) => void>();

  render(
    <BookmarksProvider>
      <Probe onValue={onValue} />
    </BookmarksProvider>,
  );

  return () => onValue.mock.lastCall?.[0];
}

afterEach(cleanup);

afterEach(() => {
  window.localStorage.clear();
});

test("starts empty when nothing is stored", () => {
  const last = renderBookmarks();

  expect(last()?.bookmarkedUrls.size).toBe(0);
  expect(last()?.isBookmarked("new-order")).toBe(false);
});

test("hydrates the bookmarks stored in localStorage", () => {
  window.localStorage.setItem(
    BOOKMARKED_URLS_STORAGE_KEY,
    JSON.stringify(["new-order", "tables-rack"]),
  );

  const last = renderBookmarks();

  expect(last()?.isBookmarked("new-order")).toBe(true);
  expect(last()?.isBookmarked("tables-rack")).toBe(true);
  expect(last()?.isBookmarked("dining-view")).toBe(false);
});

test("falls back to an empty state for malformed stored data", () => {
  window.localStorage.setItem(BOOKMARKED_URLS_STORAGE_KEY, "{not-json");

  const last = renderBookmarks();

  expect(last()?.bookmarkedUrls.size).toBe(0);
});

test("toggleBookmark adds a url and persists it to localStorage", () => {
  const last = renderBookmarks();

  act(() => {
    last()?.toggleBookmark("new-order");
  });

  expect(last()?.isBookmarked("new-order")).toBe(true);
  expect(window.localStorage.getItem(BOOKMARKED_URLS_STORAGE_KEY)).toBe(
    JSON.stringify(["new-order"]),
  );
});

test("toggleBookmark removes an existing url and persists the removal", () => {
  window.localStorage.setItem(
    BOOKMARKED_URLS_STORAGE_KEY,
    JSON.stringify(["new-order"]),
  );

  const last = renderBookmarks();

  act(() => {
    last()?.toggleBookmark("new-order");
  });

  expect(last()?.isBookmarked("new-order")).toBe(false);
  expect(window.localStorage.getItem(BOOKMARKED_URLS_STORAGE_KEY)).toBe("[]");
});

test("toggleBookmark keeps unrelated bookmarks when toggling", () => {
  window.localStorage.setItem(
    BOOKMARKED_URLS_STORAGE_KEY,
    JSON.stringify(["tables-rack"]),
  );

  const last = renderBookmarks();

  act(() => {
    last()?.toggleBookmark("new-order");
  });

  expect(window.localStorage.getItem(BOOKMARKED_URLS_STORAGE_KEY)).toBe(
    JSON.stringify(["tables-rack", "new-order"]),
  );
});
