"use client";

import * as React from "react";
import {
  useAppHotkeyList,
  useCustomHotkeys,
  useFormatForDisplay,
  useHotkeyRecorder,
} from "@tanstack/react-hotkeys";
import type { AppHotkeyId, Hotkey } from "@tanstack/react-hotkeys";

import type { AppShortcutGroup } from "@/services/shortcuts/app-hotkeys";
import { useDictionary } from "@/services/dictionary-context";
import type { ShortcutsDictionary } from "@/services/dictionary-context";
import { NoResults } from "@/app/[lang]/(panel)/components/NoResults";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { IoIosSearch } from "react-icons/io";
import Highlighter from "react-highlight-words";
import { cn } from "@/lib/utils";

const SHORTCUT_GROUPS: readonly AppShortcutGroup[] = ["general", "navigation"];

type ShortcutsLabels = ShortcutsDictionary;

function formatConflictMessage(template: string, name: string): string {
  return template.replace("{{name}}", name);
}

type ShortcutRowProps = {
  id: AppHotkeyId;
  hotkey: Hotkey | null;
  isCustom: boolean;
  searchQuery: string;
  labels: ShortcutsLabels;
};

function ShortcutRow({
  id,
  hotkey,
  isCustom,
  searchQuery,
  labels,
}: ShortcutRowProps) {
  const formatForDisplay = useFormatForDisplay();
  const { findConflicts, setCustomHotkey, resetCustomHotkey } =
    useCustomHotkeys();
  const [conflictMessage, setConflictMessage] = React.useState<string | null>(
    null,
  );

  const recorder = useHotkeyRecorder({
    validate: (recordedHotkey, context) => {
      const [conflict] = findConflicts(id, recordedHotkey, context);

      if (!conflict) {
        return true;
      }

      return formatConflictMessage(
        labels.recorder.conflict,
        labels.actions[conflict.id as AppHotkeyId],
      );
    },
    onRecord: (recordedHotkey, context) => {
      setCustomHotkey(id, recordedHotkey, context);
      setConflictMessage(null);
    },
    onReject: (rejection) => {
      setConflictMessage(
        rejection.reason === "validation" && rejection.message
          ? rejection.message
          : null,
      );
    },
    onClear: () => setCustomHotkey(id, null),
  });

  const isRecording = recorder.isRecording;

  return (
    <div className="ms-2 flex flex-col gap-2 p-1 border border-border rounded-md bg-neutral-100 dark:bg-neutral-900">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm">
          <HighlightedText text={labels.actions[id]} query={searchQuery} />
        </span>
        <div className="flex items-center gap-2">
          {isRecording ? (
            <>
              <span className="text-sm text-muted-foreground">
                {labels.recorder.recording}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={recorder.cancelRecording}
              >
                {labels.recorder.cancel}
              </Button>
            </>
          ) : (
            <>
              {hotkey ? (
                <Kbd dir="ltr">{formatForDisplay(hotkey)}</Kbd>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {labels.recorder.unassigned}
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={recorder.startRecording}
              >
                {labels.recorder.change}
              </Button>
              {isCustom ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => resetCustomHotkey(id)}
                >
                  {labels.recorder.reset}
                </Button>
              ) : null}
            </>
          )}
        </div>
      </div>
      {conflictMessage ? (
        <p className="text-sm text-destructive">{conflictMessage}</p>
      ) : null}
    </div>
  );
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  if (!query) {
    return <span>{text}</span>;
  }

  return (
    <Highlighter
      autoEscape
      textToHighlight={text}
      searchWords={[query]}
      highlightClassName="rounded-xs bg-primary/15 text-primary"
    />
  );
}

type ShortcutSearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
};

function ShortcutSearchField({
  value,
  onChange,
  placeholder,
}: ShortcutSearchFieldProps) {
  return (
    <Field>
      <InputGroup className="bg-background">
        <InputGroupInput
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />
        <InputGroupAddon align="inline-start">
          <IoIosSearch className="size-5" />
        </InputGroupAddon>
      </InputGroup>
    </Field>
  );
}

function ShortcutsForm({ className, ...props }: React.ComponentProps<"div">) {
  const { shortcuts } = useDictionary();
  const items = useAppHotkeyList();
  const { resetCustomHotkeys } = useCustomHotkeys();

  const [groupQuery, setGroupQuery] = React.useState("");
  const [itemQuery, setItemQuery] = React.useState("");

  const hasCustomShortcuts = items.some((item) => item.isCustom);

  const trimmedGroupQuery = groupQuery.trim();
  const trimmedItemQuery = itemQuery.trim();
  const normalizedGroupQuery = trimmedGroupQuery.toLowerCase();
  const normalizedItemQuery = trimmedItemQuery.toLowerCase();

  const visibleSections = SHORTCUT_GROUPS.filter(
    (group) =>
      !normalizedGroupQuery ||
      shortcuts.groups[group].toLowerCase().includes(normalizedGroupQuery),
  )
    .map((group) => ({
      group,
      items: items.filter((item) => {
        if (item.appHotkey.meta?.group !== group) {
          return false;
        }

        if (!normalizedItemQuery) {
          return true;
        }

        const label = shortcuts.actions[item.appHotkey.id as AppHotkeyId];

        return (
          label.toLowerCase().includes(normalizedItemQuery) ||
          item.appHotkey.id.toLowerCase().includes(normalizedItemQuery)
        );
      }),
    }))
    .filter((section) => section.items.length > 0);

  const hasResults = visibleSections.length > 0;

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <div>
        <h2 className="text-lg font-semibold">{shortcuts.title}</h2>
        <p className="text-sm text-muted-foreground">{shortcuts.description}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <ShortcutSearchField
          value={groupQuery}
          onChange={setGroupQuery}
          placeholder={shortcuts.search.group}
        />
        <ShortcutSearchField
          value={itemQuery}
          onChange={setItemQuery}
          placeholder={shortcuts.search.item}
        />
      </div>
      {hasResults ? (
        visibleSections.map((section) => (
          <section key={section.group} className="flex flex-col gap-2">
            <h3 className="text-md font-medium">
              <HighlightedText
                text={shortcuts.groups[section.group]}
                query={trimmedGroupQuery}
              />
            </h3>
            {section.items.map((item) => (
              <ShortcutRow
                key={item.appHotkey.id}
                id={item.appHotkey.id as AppHotkeyId}
                hotkey={item.appHotkey.hotkey}
                isCustom={item.isCustom}
                searchQuery={trimmedItemQuery}
                labels={shortcuts}
              />
            ))}
          </section>
        ))
      ) : (
        <NoResults
          label={shortcuts.search.empty}
          searchText={trimmedItemQuery || trimmedGroupQuery || undefined}
        />
      )}
      {hasCustomShortcuts ? (
        <div className="flex justify-end border-t pt-4">
          <Button variant="outline" size="sm" onClick={resetCustomHotkeys}>
            {shortcuts.recorder.resetAll}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export type { ShortcutsLabels };
export { ShortcutsForm };
