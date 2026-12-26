"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { formatTemplate } from "@/lib/format-template";

import { useDiningViewContext } from "../services/control/dining-view-context";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

/**
 * The horizontal tray under the map holding the tables that are not placed
 * yet: the selected section's own unplaced tables plus unassigned ones.
 * Clicking a tray table places it centered in the current viewport.
 */
function TablesTray() {
  const { dictionary, trayTables, canArrange, onPlaceTable } =
    useDiningViewContext();

  if (!trayTables.length) {
    return (
      <p className="mx-auto mb-1 w-fit rounded-md border bg-background px-3 py-1.5 text-sm text-muted-foreground">
        {dictionary.tray.empty}
      </p>
    );
  }

  return (
    <div className="mx-auto mb-1 flex w-[min(95%,60rem)] gap-1 overflow-x-auto rounded-md border bg-background p-2">
      {trayTables.map((table) => (
        <TrayTableButton
          key={table.id}
          table={table}
          disabled={!canArrange}
          onPlace={onPlaceTable}
          label={formatTemplate(dictionary.table.seats, {
            count: String(table.seatCount),
          })}
          ariaLabel={`${dictionary.tray.place} ${table.name}`}
        />
      ))}
    </div>
  );
}

function TrayTableButton({
  table,
  disabled,
  onPlace,
  label,
  ariaLabel,
}: {
  table: FloorTable;
  disabled: boolean;
  onPlace: (table: FloorTable) => void;
  label: string;
  ariaLabel: string;
}) {
  return (
    <Button
      variant="outline"
      disabled={disabled}
      onClick={() => onPlace(table)}
      aria-label={ariaLabel}
      className="size-14 shrink-0 flex-col justify-center gap-0.5"
    >
      <span className="max-w-full truncate px-1 text-sm font-medium">
        {table.name}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </Button>
  );
}

export { TablesTray as default };
