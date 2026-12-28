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
  activity,
  meta,
  shared,
  settings,
  shortcuts,
  children,
}: DictionaryProviderProps) {
  const value = useMemo<DictionaryContextValue>(
    () => ({ activity, meta, shared, settings, shortcuts }),
    [activity, meta, shared, settings, shortcuts],
  );

  return (
    <DictionaryContext.Provider value={value}>
      {children}
    </DictionaryContext.Provider>
  );
}

export type { DictionaryProviderProps };
export { DictionaryProvider };
