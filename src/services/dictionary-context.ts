import { createContext, useContext } from "react";
import type { Dictionary as ActivityDictionary } from "@/internalization/dictionaries/activity/dictionary";
import type { Dictionary as MetaDictionary } from "@/internalization/dictionaries/meta/dictionary";
import type { Dictionary as SharedDictionary } from "@/internalization/dictionaries/shared/dictionary";
import type { Dictionary as SettingsDictionary } from "@/internalization/dictionaries/settings/dictionary";
import type { Dictionary as ShortcutsDictionary } from "@/internalization/dictionaries/shortcuts/dictionary";
import { OutOfContextError } from "@/utils/out-of-context";

type DictionaryContextValue = {
  activity: ActivityDictionary;
  meta: MetaDictionary;
  shared: SharedDictionary;
  settings: SettingsDictionary;
  shortcuts: ShortcutsDictionary;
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
  ActivityDictionary,
  DictionaryContextValue,
  MetaDictionary,
  SharedDictionary,
  SettingsDictionary,
  ShortcutsDictionary,
};
export { DictionaryContext, useDictionary };
