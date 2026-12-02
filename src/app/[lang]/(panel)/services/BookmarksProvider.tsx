"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  getBookmarkedUrls,
  setBookmarkedUrls,
} from "../utils/local-bookmarks-manager";

import {
  BookmarksContext,
  type BookmarksContextValue,
} from "./bookmarks-context";

type BookmarksProviderProps = {
  children: ReactNode;
};

const EMPTY_URLS: ReadonlySet<string> = new Set<string>();

let snapshot: ReadonlySet<string> = EMPTY_URLS;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ReadonlySet<string> {
  return snapshot;
}

function getServerSnapshot(): ReadonlySet<string> {
  return EMPTY_URLS;
}

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

// replaces the in-memory snapshot and persists it to localStorage
function setUrls(urls: ReadonlySet<string>): void {
  snapshot = urls;
  setBookmarkedUrls(Array.from(urls));
  emit();
}

function hydrateFromStorage(): void {
  const stored = getBookmarkedUrls();

  if (
    stored.length === snapshot.size &&
    stored.every((url) => snapshot.has(url))
  ) {
    return;
  }

  snapshot = new Set(stored);
  emit();
}

function toggleBookmark(url: string): void {
  const next = new Set(snapshot);

  if (next.has(url)) {
    next.delete(url);
  } else {
    next.add(url);
  }

  setUrls(next);
}

function BookmarksProvider({ children }: BookmarksProviderProps) {
  const bookmarkedUrls = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  // reads localStorage once per mount; hydration-safe via getServerSnapshot
  useEffect(() => {
    hydrateFromStorage();
  }, []);

  const isBookmarked = useCallback(
    (url: string) => bookmarkedUrls.has(url),
    [bookmarkedUrls],
  );

  const value = useMemo<BookmarksContextValue>(
    () => ({ bookmarkedUrls, isBookmarked, toggleBookmark }),
    [bookmarkedUrls, isBookmarked],
  );

  return (
    <BookmarksContext.Provider value={value}>
      {children}
    </BookmarksContext.Provider>
  );
}

export type { BookmarksProviderProps };
export { BookmarksProvider };
