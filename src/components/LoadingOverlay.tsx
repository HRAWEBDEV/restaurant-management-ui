"use client";

import { cn } from "@/lib/utils";

import { Spinner } from "@/components/ui/spinner";

type LoadingOverlayProps = {
  className?: string;
};

function LoadingOverlay({ className }: LoadingOverlayProps) {
  return (
    <div
      aria-busy="true"
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-xs",
        className,
      )}
    >
      <Spinner className="size-8" />
    </div>
  );
}

export type { LoadingOverlayProps };
export { LoadingOverlay };
