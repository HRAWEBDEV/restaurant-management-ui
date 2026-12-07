import { createContext, useContext } from "react";

import { OutOfContextError } from "@/utils/out-of-context";

type HistoryEntry = {
  href: string;
  pathname: string;
  search: string;
};

type HistoryContextValue = {
  entries: readonly HistoryEntry[];
  current: HistoryEntry | null;
  canBack: boolean;
  back: () => void;
};

const HistoryContext = createContext<HistoryContextValue | null>(null);

function usePanelHistory(): HistoryContextValue {
  const context = useContext(HistoryContext);

  if (!context) {
    throw new OutOfContextError("usePanelHistory", "HistoryProvider");
  }

  return context;
}

export type { HistoryContextValue, HistoryEntry };
export { HistoryContext, usePanelHistory };
