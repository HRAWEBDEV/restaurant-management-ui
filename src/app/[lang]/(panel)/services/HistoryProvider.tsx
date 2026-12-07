"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  HistoryContext,
  type HistoryContextValue,
  type HistoryEntry,
} from "./history-context";

const MAX_HISTORY_DEPTH = 50;

type HistoryStore = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => readonly HistoryEntry[];
  record: (pathname: string, search: string) => void;
};

function createHistoryStore(): HistoryStore {
  let entries: HistoryEntry[] = [];
  let snapshot: readonly HistoryEntry[] = entries;
  const listeners = new Set<() => void>();

  function emit(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot() {
      return snapshot;
    },
    record(pathname, search) {
      const entry: HistoryEntry = {
        href: search ? `${pathname}?${search}` : pathname,
        pathname,
        search,
      };

      if (entries[entries.length - 1]?.href === entry.href) {
        return;
      }

      const last = entries[entries.length - 1];

      if (last && last.pathname === entry.pathname) {
        entries = [
          ...entries.slice(0, -1),
          { ...last, href: entry.href, search: entry.search },
        ];
      } else if (
        entries.length > 1 &&
        entries[entries.length - 2].href === entry.href
      ) {
        entries = entries.slice(0, -1);
      } else {
        const next = [...entries, entry];

        entries =
          next.length > MAX_HISTORY_DEPTH
            ? next.slice(-MAX_HISTORY_DEPTH)
            : next;
      }

      snapshot = entries;
      emit();
    },
  };
}

type HistoryProviderProps = {
  children: ReactNode;
};

function HistoryProvider({ children }: HistoryProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();

  const [store] = useState(createHistoryStore);

  const entries = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );

  useEffect(() => {
    store.record(pathname, search);
  }, [store, pathname, search]);

  const back = useCallback(() => {
    router.back();
  }, [router]);

  const value = useMemo<HistoryContextValue>(() => {
    const current = entries[entries.length - 1] ?? null;

    return { entries, current, canBack: entries.length > 1, back };
  }, [entries, back]);

  return (
    <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>
  );
}

export type { HistoryProviderProps };
export { HistoryProvider };
