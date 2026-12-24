"use client";

import * as React from "react";
import { Columns2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type ColumnsManagerColumn = {
  id: string;
  label: string;
  isVisible: boolean;
  onToggle: (visible: boolean) => void;
};

/**
 * Column visibility control for a table card header: a menu of checkbox
 * items, one per hideable column. Fixed columns (e.g. row actions) are
 * simply not passed in. Presentational — each list resolves visibility
 * against its own column state.
 */
function ColumnsManager({
  label,
  columns,
  menuAlign,
}: {
  label: string;
  columns: ColumnsManagerColumn[];
  menuAlign: "start" | "end";
}) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-sm" aria-label={label} />}
            />
          }
        >
          <Columns2Icon />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align={menuAlign} className="w-40">
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            className="min-h-9"
            // Toggling several columns in a row must not close the menu.
            closeOnClick={false}
            checked={column.isVisible}
            onCheckedChange={(checked) => column.onToggle(checked)}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export type { ColumnsManagerColumn };
export { ColumnsManager };
