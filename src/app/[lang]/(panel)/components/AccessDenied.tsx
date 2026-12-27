"use client";

import { ShieldBanIcon } from "lucide-react";

import { useDictionary } from "@/services/dictionary-context";

type AccessDeniedProps = {
  className?: string;
};

/**
 * Page-level "no access" state, rendered by `PermissionGate` when the
 * caller's active roles do not grant the page's permission. Fills the page
 * content area; strings come from the shared dictionary.
 */
function AccessDenied({ className }: AccessDeniedProps) {
  const { shared } = useDictionary();
  const accessDenied = shared.accessDenied;

  return (
    <div
      data-slot="access-denied"
      className={
        className ??
        "flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-6 text-center"
      }
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <ShieldBanIcon className="size-6 text-muted-foreground" />
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold">{accessDenied.title}</h2>
        <p className="text-muted-foreground">{accessDenied.description}</p>
      </div>
    </div>
  );
}

export type { AccessDeniedProps };
export { AccessDenied };
