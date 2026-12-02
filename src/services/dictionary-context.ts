import { createContext, useContext } from "react";
import type { Dictionary as MetaDictionary } from "@/internalization/dictionaries/meta/dictionary";
import type { Dictionary as SharedDictionary } from "@/internalization/dictionaries/shared/dictionary";
import type { Dictionary as SettingsDictionary } from "@/internalization/dictionaries/settings/dictionary";
import { OutOfContextError } from "@/utils/out-of-context";

type DictionaryContextValue = {
  meta: MetaDictionary;
  shared: SharedDictionary;
  settings: SettingsDictionary;
};

const DictionaryContext = createContext<DictionaryContextValue | null>(null);

function useDictionary(): DictionaryContextValue {
  const context = useContext(DictionaryContext);

  if (!context) {
    throw new OutOfContextError("useDictionary", "DictionaryProvider");
  }

  return context;
}

export type {
  DictionaryContextValue,
  MetaDictionary,
  SharedDictionary,
  SettingsDictionary,
};
export { DictionaryContext, useDictionary };
