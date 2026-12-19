"use client";

import { RefreshCcwIcon, TriangleAlertIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useDictionary } from "@/services/dictionary-context";

type FullScreenErrorProps = {
  onRetry: () => void;
};

function FullScreenError({ onRetry }: FullScreenErrorProps) {
  const { shared } = useDictionary();

  return (
    <main className="flex min-h-svh flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <TriangleAlertIcon className="size-6 text-muted-foreground" />
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{shared.fullScreenError.title}</h1>
        <p className="text-muted-foreground">
          {shared.fullScreenError.description}
        </p>
      </div>
      <Button onClick={onRetry}>
        <RefreshCcwIcon />
        {shared.fullScreenError.retry}
      </Button>
    </main>
  );
}

export type { FullScreenErrorProps };
export { FullScreenError };
