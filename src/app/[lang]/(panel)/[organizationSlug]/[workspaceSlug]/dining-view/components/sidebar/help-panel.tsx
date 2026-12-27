"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { useDiningViewContext } from "../../services/control/dining-view-context";
import { TABLE_STATE_ENTRIES } from "../../utils/table-states";
import { FLOOR_TABLE_STATES } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

/**
 * The sidebar's help tab: the legend that says which color (and, once
 * defined, which icon) belongs to which table state. It renders straight
 * from the state registry, so it can never drift from the map's cards.
 */
function HelpPanel() {
  const { dictionary } = useDiningViewContext();

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-base font-semibold">{dictionary.help.title}</h3>
      <p className="text-xs text-muted-foreground">{dictionary.help.description}</p>

      <ul className="flex flex-col gap-2 text-sm">
        {FLOOR_TABLE_STATES.map((state) => {
          const entry = TABLE_STATE_ENTRIES[state];
          const Icon = entry.icon;

          return (
            <li key={state} className="flex items-center gap-2">
              {Icon ? (
                <Icon className="size-4 shrink-0" />
              ) : (
                <span
                  aria-hidden
                  className={cn("size-3 shrink-0 rounded-full", entry.strongClass)}
                />
              )}
              {dictionary.states[state]}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export { HelpPanel as default };
