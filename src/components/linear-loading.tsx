import * as React from "react";

import { cn } from "@/lib/utils";

type LinearLoadingProps = React.ComponentProps<"div"> & {
  /** Accessible name announced by the indeterminate progress bar. */
  label: string;
};

/**
 * Indeterminate linear progress bar for page-level data loads.
 *
 * Render it at the top of the page content while its queries are pending,
 * with the rest of the page (filters disabled, table with skeleton rows)
 * staying visible — never swap the whole page for a spinner.
 */
function LinearLoading({ className, label, ...props }: LinearLoadingProps) {
  return (
    <div
      data-slot="linear-loading"
      role="progressbar"
      aria-label={label}
      className={cn(
        "relative h-1 w-full overflow-hidden bg-primary",
        className,
      )}
      {...props}
    >
      <div className="absolute -top-px left-0 h-[6px] w-1/2 bg-background animate-slide-3s" />
      <div className="absolute -top-px left-0 h-[6px] w-1/4 bg-background animate-slide-2s" />
    </div>
  );
}

export { LinearLoading };
export type { LinearLoadingProps };
