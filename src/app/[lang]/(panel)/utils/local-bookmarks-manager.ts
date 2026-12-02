import { z } from "zod";

const BOOKMARKED_URLS_STORAGE_KEY = "bookmarkedUrls";

const bookmarkedUrlsSchema = z.array(z.string());

function getBookmarkedUrls(): string[] {
  if (typeof window === "undefined") return [];

  const raw = window.localStorage.getItem(BOOKMARKED_URLS_STORAGE_KEY);

  if (!raw) return [];

  try {
    const result = bookmarkedUrlsSchema.safeParse(JSON.parse(raw));

    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

function setBookmarkedUrls(urls: string[]): void {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(
    BOOKMARKED_URLS_STORAGE_KEY,
    JSON.stringify(urls),
  );
}

export {
  BOOKMARKED_URLS_STORAGE_KEY,
  getBookmarkedUrls,
  setBookmarkedUrls,
};
