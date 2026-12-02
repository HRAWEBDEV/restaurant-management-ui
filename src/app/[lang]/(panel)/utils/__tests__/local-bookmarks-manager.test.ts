import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test } from "vitest";

import {
  BOOKMARKED_URLS_STORAGE_KEY,
  getBookmarkedUrls,
  setBookmarkedUrls,
} from "../local-bookmarks-manager";

afterEach(() => {
  window.localStorage.clear();
});

test("returns an empty list when nothing is stored", () => {
  expect(getBookmarkedUrls()).toEqual([]);
});

test("round-trips the stored urls", () => {
  setBookmarkedUrls(["new-order", "tables-rack"]);

  expect(getBookmarkedUrls()).toEqual(["new-order", "tables-rack"]);
  expect(window.localStorage.getItem(BOOKMARKED_URLS_STORAGE_KEY)).toBe(
    JSON.stringify(["new-order", "tables-rack"]),
  );
});

test("returns an empty list for malformed JSON", () => {
  window.localStorage.setItem(BOOKMARKED_URLS_STORAGE_KEY, "{not-json");

  expect(getBookmarkedUrls()).toEqual([]);
});

test("returns an empty list when the stored value has an invalid shape", () => {
  window.localStorage.setItem(BOOKMARKED_URLS_STORAGE_KEY, '"new-order"');

  expect(getBookmarkedUrls()).toEqual([]);
});

test("returns an empty list when the stored value contains non-strings", () => {
  window.localStorage.setItem(
    BOOKMARKED_URLS_STORAGE_KEY,
    JSON.stringify(["new-order", 1]),
  );

  expect(getBookmarkedUrls()).toEqual([]);
});
