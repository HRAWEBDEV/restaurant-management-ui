"use client";

import { ArrowLeftIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { usePanelHistory } from "../services/history-context";

type HeaderBackButtonProps = {
  label: string;
};

function HeaderBackButton({ label }: HeaderBackButtonProps) {
  const { canBack, back } = usePanelHistory();

  return (
    <Tooltip>
      <div className="hidden lg:flex">
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="-ms-1 rounded-full rtl:rotate-180 [&_svg]:size-5 text-destructive"
              aria-label={label}
              disabled={!canBack}
              onClick={back}
            />
          }
        >
          <ArrowLeftIcon className="size-4" />
        </TooltipTrigger>
      </div>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export type { HeaderBackButtonProps };
export { HeaderBackButton };
