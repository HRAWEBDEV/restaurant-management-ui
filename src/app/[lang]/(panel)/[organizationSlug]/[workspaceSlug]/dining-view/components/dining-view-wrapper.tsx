"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PlusIcon, RefreshCwIcon } from "lucide-react";

import { getTenantBasePath } from "@/app/[lang]/(panel)/utils/get-tenant-base-path";
import { Button } from "@/components/ui/button";
import { LinearLoading } from "@/components/linear-loading";

import { useDiningViewContext } from "../services/control/dining-view-context";
import DiningCanvas from "./dining-canvas";
import DiningSidebar from "./sidebar/dining-sidebar";
import DiningTools from "./dining-tools";

/**
 * Full-bleed page shell: the map fills the panel and the tools float over
 * its bottom edge. While loading the shell stays up (linear bar + canvas
 * skeletons); settled errors and the no-sections state replace the content.
 */
function DiningViewWrapper() {
  const { dictionary, sections, isLoading, isError, onReload } =
    useDiningViewContext();

  const pathname = usePathname() ?? "";
  const tenantBasePath = getTenantBasePath(pathname);

  if (isError) {
    return (
      <div className="flex grow flex-col items-center justify-center gap-4 p-6 text-center">
        <h2 className="text-lg font-semibold">{dictionary.error.title}</h2>
        <Button onClick={onReload}>
          <RefreshCwIcon />
          {dictionary.error.reload}
        </Button>
      </div>
    );
  }

  if (!isLoading && sections.length === 0) {
    return (
      <div className="flex grow flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="max-w-md text-sm text-muted-foreground">
          {dictionary.section.empty}
        </p>
        <Button render={<Link href={`${tenantBasePath}/floor/sections`} />}>
          <PlusIcon />
          {dictionary.section.createSections}
        </Button>
      </div>
    );
  }

  return (
    <div className="relative flex grow flex-col overflow-hidden">
      {isLoading && (
        <LinearLoading label={dictionary.loading} className="absolute inset-x-0 top-0 z-6" />
      )}

      <DiningCanvas />
      <DiningSidebar />
      <DiningTools />
    </div>
  );
}

export { DiningViewWrapper as default };
