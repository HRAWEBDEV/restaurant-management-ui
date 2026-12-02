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
  settings,
  children,
}: DictionaryProviderProps) {
  const value = useMemo<DictionaryContextValue>(
    () => ({ meta, shared, settings }),
    [meta, shared, settings],
  );

  return (
    <DictionaryContext.Provider value={value}>
      {children}
    </DictionaryContext.Provider>
  );
}

export type { DictionaryProviderProps };
export { DictionaryProvider };
