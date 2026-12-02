import { createContext, useContext } from "react";

import { OutOfContextError } from "@/utils/out-of-context";

type BookmarksContextValue = {
  bookmarkedUrls: ReadonlySet<string>;
  isBookmarked: (url: string) => boolean;
  toggleBookmark: (url: string) => void;
};

const BookmarksContext = createContext<BookmarksContextValue | null>(null);

function useBookmarks(): BookmarksContextValue {
  const context = useContext(BookmarksContext);

  if (!context) {
    throw new OutOfContextError("useBookmarks", "BookmarksProvider");
  }

  return context;
}

export type { BookmarksContextValue };
export { BookmarksContext, useBookmarks };
