"use client";

import * as React from "react";

import { useIsMobile } from "@/hooks/use-mobile";
import { useDirection } from "@/components/ui/direction";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { useDiningViewContext } from "../../services/control/dining-view-context";
import FiltersPanel from "./filters-panel";
import HelpPanel from "./help-panel";
import TableInfoPanel from "./table-info-panel";

type DiningSidebarTab = "table" | "help" | "filters";

/**
 * The floating end sidebar: three tabs over the map — the selected
 * table's details, the state legend and the filters. On small screens it
 * takes over the whole viewport as a sheet; on desktop it floats at the
 * inline end with a height capped to the map area (the bottom tool pill
 * stays reachable), hence the justified arbitrary height.
 *
 * The table tab is only enabled while a table is selected; if the
 * selection clears while it is the active tab, the sidebar falls back to
 * the help tab instead of showing a disabled active tab.
 */
function DiningSidebar() {
  const { dictionary, isSidebarOpen, onToggleSidebar, selectedTableIds } =
    useDiningViewContext();
  const isMobile = useIsMobile();
  const direction = useDirection();
  const [requestedTab, setRequestedTab] = React.useState<DiningSidebarTab>("help");
  const isTableTabAvailable = selectedTableIds.length > 0;

  // The table tab is only meaningful with a selection; a cleared selection
  // resolves back to the help tab instead of an active-but-disabled tab.
  // Derived (not an effect) so no cascading render can happen.
  const activeTab =
    requestedTab === "table" && !isTableTabAvailable ? "help" : requestedTab;

  const content = (
    <Tabs
      value={activeTab}
      onValueChange={(value) => setRequestedTab(value as DiningSidebarTab)}
      className="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <TabsList className="w-full">
        <TabsTrigger value="table" disabled={!isTableTabAvailable}>
          {dictionary.sidebar.tabs.table}
        </TabsTrigger>
        <TabsTrigger value="help">{dictionary.sidebar.tabs.help}</TabsTrigger>
        <TabsTrigger value="filters">
          {dictionary.sidebar.tabs.filters}
        </TabsTrigger>
      </TabsList>

      <TabsContent
        value="table"
        className="thin-scrollbar min-h-0 min-w-0 overflow-x-hidden overflow-y-auto"
      >
        <TableInfoPanel />
      </TabsContent>
      <TabsContent
        value="help"
        className="thin-scrollbar min-h-0 min-w-0 overflow-x-hidden overflow-y-auto"
      >
        <HelpPanel />
      </TabsContent>
      <TabsContent
        value="filters"
        className="thin-scrollbar min-h-0 min-w-0 overflow-x-hidden overflow-y-auto"
      >
        <FiltersPanel />
      </TabsContent>
    </Tabs>
  );

  if (isMobile) {
    return (
      <Sheet
        open={isSidebarOpen}
        onOpenChange={(open) => {
          if (!open) onToggleSidebar();
        }}
      >
        <SheetContent
          side="right"
          className="h-full w-full gap-2 sm:max-w-full"
          aria-label={dictionary.sidebar.title}
        >
          <SheetHeader className="p-3 pb-0">
            <SheetTitle className="text-base">
              {dictionary.sidebar.title}
            </SheetTitle>
          </SheetHeader>
          {content}
        </SheetContent>
      </Sheet>
    );
  }

  if (!isSidebarOpen) return null;

  // The map is physically LTR, so the sidebar docks at the map's physical
  // end edge in every locale. `inset-inline-end` maps to a physical edge
  // from the *positioned element's own* direction, so the aside itself is
  // dir="ltr" — its `end-2` is the physical end side regardless of locale —
  // and an inner wrapper restores the document direction so the panel's
  // text and logical utilities stay RTL-correct.
  return (
    <aside
      dir="ltr"
      aria-label={dictionary.sidebar.title}
      className="absolute end-2 top-2 z-5 flex h-[min(30rem,calc(100%-6rem))] w-72 flex-col overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg"
    >
      <div dir={direction} className="flex min-h-0 flex-1 flex-col">
        {content}
      </div>
    </aside>
  );
}

export { DiningSidebar as default };
