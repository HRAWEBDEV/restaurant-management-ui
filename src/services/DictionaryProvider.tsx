"use client";

import { useMemo, type ReactNode } from "react";
import {
  DictionaryContext,
  type DictionaryContextValue,
} from "./dictionary-context";

type DictionaryProviderProps = DictionaryContextValue & {
  children: ReactNode;
};

function DictionaryProvider({
  meta,
  shared,
  children,
}: DictionaryProviderProps) {
  const value = useMemo<DictionaryContextValue>(
    () => ({ meta, shared }),
    [meta, shared],
  );

  return (
    <DictionaryContext.Provider value={value}>
      {children}
    </DictionaryContext.Provider>
  );
}

export type { DictionaryProviderProps };
export { DictionaryProvider };
