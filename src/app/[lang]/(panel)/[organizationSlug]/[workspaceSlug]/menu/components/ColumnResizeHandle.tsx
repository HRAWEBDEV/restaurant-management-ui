"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/** Arrow-key resize step on a focused resize handle. */
export const RESIZE_KEYBOARD_STEP_PX = 24;

/**
 * Drag handle on the inline-end edge of a resizable column head. Pointer
 * interactions go through TanStack's `getResizeHandler` (which handles the
 * document-level move listeners and the RTL delta itself); the arrow keys
 * step the size through `setColumnSizing` so the column is also
 * keyboard-operable. Double-click restores the configured default width.
 */
function ColumnResizeHandle({
  label,
  direction,
  width,
  minWidth,
  isResizing,
  onStartResize,
  onResizeByStep,
  onReset,
}: {
  label: string;
  direction: "ltr" | "rtl";
  width: number;
  minWidth: number;
  isResizing: boolean;
  onStartResize: (event: unknown) => void;
  onResizeByStep: (step: number) => void;
  onReset: () => void;
}) {
  // The handle sits at the inline-end edge, which is the left border in
  // RTL, so the widening arrow flips with the layout direction.
  const widenKey = direction === "rtl" ? "ArrowLeft" : "ArrowRight";
  const shrinkKey = direction === "rtl" ? "ArrowRight" : "ArrowLeft";

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={minWidth}
      aria-valuenow={Math.round(width)}
      tabIndex={0}
      onMouseDown={onStartResize}
      onTouchStart={onStartResize}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        if (event.key === widenKey) {
          event.preventDefault();
          onResizeByStep(RESIZE_KEYBOARD_STEP_PX);

          return;
        }

        if (event.key === shrinkKey) {
          event.preventDefault();
          onResizeByStep(-RESIZE_KEYBOARD_STEP_PX);
        }
      }}
      className={cn(
        "absolute inset-y-0 end-0 z-10 w-2.5 cursor-col-resize touch-none select-none rounded-e-sm outline-none",
        "hover:bg-ring/20 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        isResizing && "bg-ring/30",
      )}
    />
  );
}

export { ColumnResizeHandle };
