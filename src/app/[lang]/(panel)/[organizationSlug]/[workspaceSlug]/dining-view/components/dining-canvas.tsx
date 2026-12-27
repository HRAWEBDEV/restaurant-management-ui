"use client";

import * as React from "react";
import { DragDropProvider } from "@dnd-kit/react";

import { Skeleton } from "@/components/ui/skeleton";

import { useDiningViewContext } from "../services/control/dining-view-context";
import {
  CANVAS_CELLS,
  GRID_CELL_PX,
  SIDEBAR_DOCK_PX,
  pxFromCells,
} from "../utils/canvas-coordinates";
import { hasActiveFilters } from "../utils/filter-tables";
import DiningTableCard from "./dining-table-card";

const LOADING_SKELETON_COUNT = 5;

/**
 * The scrollable floor map. The **scroll wrapper** is `direction: ltr`, not
 * just the grid surface: in an RTL scroll container `scrollLeft` anchors to
 * the right edge (0 initially, negative leftward), which breaks the
 * viewport-center math for click-to-place. Same reasoning as the old
 * alin-cloud dining grid and the `Switch` wrapper — cell coordinates are
 * physical.
 */
function DiningCanvas() {
  const {
    dictionary,
    canvasTables,
    filters,
    isSidebarDocked,
    isLoading,
    onDragEndTable,
    onToggleTableSelection,
    canvasWrapperRef,
    canvasRef,
  } = useDiningViewContext();
  const tablesById = React.useMemo(
    () =>
      new Map(canvasTables.map((table) => [table.id, table] as const)),
    [canvasTables]
  );

  return (
    <div
      ref={canvasWrapperRef}
      dir="ltr"
      style={
        {
          "--grid-size": `${GRID_CELL_PX}px`,
          // While the sidebar is docked, keep a scrollable strip as wide as
          // the sidebar at the map's end edge so tables can always be
          // scrolled out from behind it. The wrapper is dir="ltr", so the
          // logical end padding is the physical end the sidebar docks at,
          // in every locale.
          paddingInlineEnd: isSidebarDocked ? SIDEBAR_DOCK_PX : undefined,
        } as React.CSSProperties
      }
      className="grow overflow-auto"
    >
      <div
        ref={canvasRef}
        dir="ltr"
        role="application"
        aria-label={dictionary.canvas.label}
        style={{
          width: pxFromCells(CANVAS_CELLS),
          height: pxFromCells(CANVAS_CELLS),
        }}
        onClick={() => onToggleTableSelection({ tableId: null })}
        className="relative bg-[repeating-linear-gradient(0deg,transparent,transparent_calc(var(--grid-size)-1px),var(--color-border)_calc(var(--grid-size)-1px),var(--color-border)_var(--grid-size)),repeating-linear-gradient(-90deg,transparent,transparent_calc(var(--grid-size)-1px),var(--color-border)_calc(var(--grid-size)-1px),var(--color-border)_var(--grid-size))] bg-size-[var(--grid-size)_var(--grid-size)]"
      >
        <DragDropProvider
          onDragEnd={({ operation }) => {
            if (operation.canceled || !operation.source?.id) return;

            const table = tablesById.get(operation.source.id as string);

            if (!table) return;

            onDragEndTable(table, {
              x: operation.transform.x,
              y: operation.transform.y,
            });
          }}
        >
          {canvasTables.map((table) => (
            <DiningTableCard key={table.id} table={table} />
          ))}
        </DragDropProvider>

        {isLoading &&
          Array.from({ length: LOADING_SKELETON_COUNT }, (_, index) => (
            <Skeleton
              key={index}
              style={{
                width: pxFromCells(2),
                height: pxFromCells(2),
                translate: `${pxFromCells(2 + index * 3)}px ${pxFromCells(2)}px`,
              }}
              className="absolute start-0 top-0 rounded-md"
            />
          ))}

        {!isLoading &&
          canvasTables.length === 0 &&
          (hasActiveFilters(filters) ? (
            <p className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-md bg-background/80 px-3 py-1.5 text-sm text-muted-foreground">
              {dictionary.filters.emptyResult}
            </p>
          ) : (
            <p className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-md bg-background/80 px-3 py-1.5 text-sm text-muted-foreground">
              {dictionary.canvas.emptyHint}
            </p>
          ))}
      </div>
    </div>
  );
}

export { DiningCanvas as default };
