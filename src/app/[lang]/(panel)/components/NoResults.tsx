"use client";

import { SearchXIcon } from "lucide-react";

type NoResultsProps = {
  label: string;
  searchText?: string;
};

function NoResults({ label, searchText }: NoResultsProps) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center text-muted-foreground group-data-[collapsible=icon]:hidden">
      <SearchXIcon className="size-8 shrink-0" />
      <p className="text-sm font-medium">{label}</p>
      {searchText ? <p className="text-xs">{searchText}</p> : null}
    </div>
  );
}

export type { NoResultsProps };
export { NoResults };
