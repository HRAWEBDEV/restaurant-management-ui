"use client";

import * as React from "react";
import { PinIcon, PinOffIcon } from "lucide-react";
import type { ColumnPinningPosition } from "@tanstack/react-table";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Pin control in a pinnable column head: a tooltip-wrapped menu trigger with
 * pin-to-start / pin-to-end / unpin actions (unpin is offered only while the
 * column is pinned). Positions are TanStack's logical start/end regions, so
 * they follow the layout direction automatically.
 */
function ColumnPinMenu({
  label,
  menuAlign,
  isPinned,
  onPin,
  pinToStartLabel,
  pinToEndLabel,
  unpinLabel,
}: {
  label: string;
  menuAlign: "start" | "end";
  isPinned: ColumnPinningPosition;
  onPin: (position: ColumnPinningPosition) => void;
  pinToStartLabel: string;
  pinToEndLabel: string;
  unpinLabel: string;
}) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="opacity-50 transition-opacity hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
                  aria-label={label}
                />
              }
            />
          }
        >
          <PinIcon fill={isPinned ? "currentColor" : "none"} />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align={menuAlign} className="w-40">
        {isPinned !== "start" ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onPin("start")}>
            <PinIcon />
            {pinToStartLabel}
          </DropdownMenuItem>
        ) : null}
        {isPinned !== "end" ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onPin("end")}>
            <PinIcon />
            {pinToEndLabel}
          </DropdownMenuItem>
        ) : null}
        {isPinned ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onPin(false)}>
            <PinOffIcon />
            {unpinLabel}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { ColumnPinMenu };
