"use client";

import { HistoryIcon } from "lucide-react";

import { useDictionary } from "@/services/dictionary-context";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type ActivityHistoryButtonProps = {
  onClick: () => void;
  className?: string;
};

/**
 * The history affordance shared by every activity-feed host: an icon button
 * with a tooltip whose text matches its localized `aria-label` (the shared
 * `activity.open` string). Hosts gate rendering on `activity:read` and own
 * the dialog state — this button only opens it.
 */
function ActivityHistoryButton({ onClick, className }: ActivityHistoryButtonProps) {
  const { open } = useDictionary().activity;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={open}
            className={className}
            onClick={onClick}
          />
        }
      >
        <HistoryIcon />
      </TooltipTrigger>
      <TooltipContent>{open}</TooltipContent>
    </Tooltip>
  );
}

export type { ActivityHistoryButtonProps };
export { ActivityHistoryButton };
