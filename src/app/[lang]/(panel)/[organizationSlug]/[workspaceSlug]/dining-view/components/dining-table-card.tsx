"use client";

import * as React from "react";
import { useDraggable } from "@dnd-kit/react";
import { SnapModifier } from "@dnd-kit/abstract/modifiers";
import { RestrictToElement } from "@dnd-kit/dom/modifiers";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatTemplate } from "@/lib/format-template";

import { useDiningViewContext } from "../services/control/dining-view-context";
import { GRID_CELL_PX, pxFromCells } from "../utils/canvas-coordinates";
import { getTableStateEntry } from "../utils/table-states";
import { getTableSizeCells } from "../utils/table-size";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

type DiningTableCardProps = {
  table: FloorTable;
};

/**
 * One table on the floor map.
 *
 * The wrapper carries the position: the CSS `translate` property (not
 * `transform`, so dnd-kit's drag `transform` composes with it) and the cell
 * size in pixels. The draggable ref stays on the button — dnd-kit's pointer
 * sensor refuses to activate drags whose target is an interactive element
 * *other than* the draggable itself, so attaching the ref to the wrapper
 * under an interactive child silently kills dragging.
 *
 * The selection outline lives on the button for the same reason: dnd-kit
 * transforms the draggable during the drag, so an outline on the button
 * travels with the card instead of staying still.
 *
 * The card background is the table state's surface token and the small
 * corner dot repeats the state in its strong color — color alone never
 * carries the state, the accessible name states it and the sidebar's
 * help legend spells the mapping out. Selecting stays possible for
 * every role (the info panel is read-only); only arranging is
 * permission-gated.
 */
function DiningTableCard({ table }: DiningTableCardProps) {
  const {
    dictionary,
    selectedTableIds,
    onToggleTableSelection,
    canArrange,
    canvasRef,
  } = useDiningViewContext();

  const isSelected = selectedTableIds.some((id) => id === table.id);
  const size = getTableSizeCells(table.seatCount);
  const stateEntry = getTableStateEntry(table.state);
  const stateLabel = dictionary.states[table.state];

  const { ref, isDragging } = useDraggable({
    id: table.id,
    disabled: !canArrange,
    modifiers: [
      // eslint-disable-next-line react-hooks/refs -- the canvas element is stable for the whole map
      RestrictToElement.configure({
        element() {
          return canvasRef.current;
        },
      }),
      SnapModifier.configure({ size: GRID_CELL_PX }),
    ],
  });

  function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onToggleTableSelection({
      tableId: table.id,
      range: event.ctrlKey || event.metaKey,
    });
  }

  return (
    <div
      style={{
        width: pxFromCells(size.widthCells),
        height: pxFromCells(size.heightCells),
        translate: `${pxFromCells(table.posX ?? 0)}px ${pxFromCells(table.posY ?? 0)}px`,
      }}
      className="absolute start-0 top-0 isolate"
    >
      <Button
        ref={ref}
        data-is-selected={isSelected}
        data-is-dragging={isDragging}
        variant="outline"
        aria-label={`${dictionary.canvas.select}: ${table.name}, ${stateLabel}`}
        onClick={handleClick}
        className={cn(
          "relative flex size-full flex-col justify-center gap-0.5 overflow-hidden rounded-md p-1 text-start",
          stateEntry.surfaceClass,
          canArrange && "cursor-grab active:cursor-grabbing",
          "data-[is-selected=true]:outline-2 data-[is-selected=true]:outline-solid data-[is-selected=true]:outline-primary data-[is-dragging=true]:z-10 data-[is-dragging=true]:shadow-lg"
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute end-1 top-1 size-2.5 rounded-full ring-1 ring-background/50",
            stateEntry.strongClass
          )}
        />
        <span className="line-clamp-2 w-full px-1 text-sm leading-tight font-medium">
          {table.name}
        </span>
        <span className="w-full px-1 text-xs leading-none text-muted-foreground">
          {formatTemplate(dictionary.table.seats, {
            count: String(table.seatCount),
          })}
        </span>
      </Button>
    </div>
  );
}

export type { DiningTableCardProps };
export { DiningTableCard as default };
