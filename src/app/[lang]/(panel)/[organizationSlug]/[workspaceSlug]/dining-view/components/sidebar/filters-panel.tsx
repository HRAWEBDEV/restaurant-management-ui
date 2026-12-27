"use client";

import * as React from "react";
import { RotateCcwIcon, SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

import { useDiningViewContext } from "../../services/control/dining-view-context";
import { TABLE_STATE_ENTRIES, type TableState } from "../../utils/table-states";
import { FLOOR_TABLE_STATES } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

/**
 * The sidebar's filters tab: state chips, a name search, a seat-count
 * range and the merged/unplaced show toggles. Every change updates the
 * provider's filter state, which filters the map and the tray live; the
 * reset button restores the defaults.
 */
function FiltersPanel() {
  const { dictionary, filters, onFiltersChange, onResetFilters } =
    useDiningViewContext();

  function parseSeatBound(value: string): number | null {
    if (value.trim() === "") return null;

    const parsed = Number(value);

    return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : null;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{dictionary.filters.title}</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={onResetFilters}
          aria-label={dictionary.filters.reset}
        >
          <RotateCcwIcon className="size-4" />
          {dictionary.filters.reset}
        </Button>
      </div>

      <div className="relative">
        <SearchIcon
          aria-hidden
          className="absolute top-1/2 start-2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={filters.query}
          onChange={(event) => onFiltersChange({ query: event.target.value })}
          placeholder={dictionary.filters.namePlaceholder}
          aria-label={dictionary.filters.name}
          className="ps-8"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{dictionary.filters.state}</span>
        <ToggleGroup
          value={filters.states}
          onValueChange={(groupValue) =>
            onFiltersChange({ states: groupValue as TableState[] })
          }
          variant="outline"
          size="sm"
          className="w-full flex-wrap"
        >
          {FLOOR_TABLE_STATES.map((state) => {
            const label = dictionary.states[state];

            return (
              <ToggleGroupItem
                key={state}
                value={state}
                aria-label={label}
                className="gap-1.5 px-2"
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-2 rounded-full",
                    TABLE_STATE_ENTRIES[state].strongClass
                  )}
                />
                {label}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{dictionary.filters.seats}</span>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={0}
            value={filters.seatMin ?? ""}
            onChange={(event) =>
              onFiltersChange({ seatMin: parseSeatBound(event.target.value) })
            }
            placeholder={dictionary.filters.seatsMin}
            aria-label={`${dictionary.filters.seats} — ${dictionary.filters.seatsMin}`}
          />
          <Input
            type="number"
            min={0}
            value={filters.seatMax ?? ""}
            onChange={(event) =>
              onFiltersChange({ seatMax: parseSeatBound(event.target.value) })
            }
            placeholder={dictionary.filters.seatsMax}
            aria-label={`${dictionary.filters.seats} — ${dictionary.filters.seatsMax}`}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <VisibilityToggle
          label={dictionary.filters.merged}
          checked={filters.showMerged}
          onChange={(checked) => onFiltersChange({ showMerged: checked })}
        />
        <VisibilityToggle
          label={dictionary.filters.unplaced}
          checked={filters.showUnplaced}
          onChange={(checked) => onFiltersChange({ showUnplaced: checked })}
        />
      </div>
    </div>
  );
}

function VisibilityToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 text-sm">
      <span>{label}</span>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
      />
    </label>
  );
}

export { FiltersPanel as default };
