"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { LinearLoading } from "@/components/linear-loading";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

import type { MenuItem } from "../schemas/catalog-item-schema";
import {
  CATALOG_ITEMS_PATH,
  getMenuItemById,
} from "../services/catalog-item-service";
import { ItemVariantsPanel } from "./ItemVariantsPanel";
import { ItemModifierGroupsPanel } from "./ItemModifierGroupsPanel";
import { ItemAvailabilityPanel } from "./ItemAvailabilityPanel";
import { ItemSoldOutPanel } from "./ItemSoldOutPanel";

type ItemEditorTab =
  | "variants"
  | "modifierGroups"
  | "availability"
  | "soldOut";

type ItemEditorProps = {
  itemId: string;
  dictionary: MenuDictionary["items"];
  /** The tab the editor starts on; row actions open a specific one. */
  defaultTab?: ItemEditorTab;
};

/**
 * The item editor body: the item's full configuration across tabs —
 * variants, attached modifier groups, availability windows, and the
 * 86 (sold-out) switch. Basics live in the quick edit dialog instead.
 * Hosted by {@link ItemEditorDialog}, which supplies the dialog title.
 */
function ItemEditor({ itemId, dictionary, defaultTab }: ItemEditorProps) {
  const editor = dictionary.editor;
  const { canWorkspace } = usePermissions();

  const queryKey = React.useMemo(
    () => [CATALOG_ITEMS_PATH, itemId],
    [itemId],
  );
  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => getMenuItemById(itemId),
  });

  const item: MenuItem | null = data?.item ?? null;

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <LinearLoading label={editor.loading} />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <p className="text-sm text-muted-foreground">{editor.notFound}</p>
      </div>
    );
  }

  return (
    <Tabs
      defaultValue={defaultTab ?? "variants"}
      className="flex min-h-0 flex-1 flex-col gap-4"
    >
      {/* Equal-width triggers; the wrapper scrolls when they overflow and
          centers them (auto margins collapse to 0 while overflowing, so the
          scrolled-out start edge stays reachable). */}
      <div className="w-full overflow-x-auto">
        <TabsList className="mx-auto flex w-max">
          <TabsTrigger className="w-36 flex-none" value="variants">
            {editor.tabs.variants}
          </TabsTrigger>
          <TabsTrigger className="w-36 flex-none" value="modifierGroups">
            {editor.tabs.modifierGroups}
          </TabsTrigger>
          <TabsTrigger className="w-36 flex-none" value="availability">
            {editor.tabs.availability}
          </TabsTrigger>
          <TabsTrigger className="w-36 flex-none" value="soldOut">
            {editor.tabs.soldOut}
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent
        value="variants"
        className="flex min-h-0 flex-1 flex-col gap-3"
      >
        <ItemVariantsPanel
          itemId={itemId}
          dictionary={dictionary}
          canCreate={canWorkspace("catalog:item:create")}
          canUpdate={canWorkspace("catalog:item:update")}
          canDelete={canWorkspace("catalog:item:delete")}
        />
      </TabsContent>
      <TabsContent
        value="modifierGroups"
        className="flex min-h-0 flex-1 flex-col gap-3"
      >
        <ItemModifierGroupsPanel itemId={itemId} dictionary={dictionary} />
      </TabsContent>
      <TabsContent
        value="availability"
        className="flex min-h-0 flex-1 flex-col gap-3"
      >
        <ItemAvailabilityPanel itemId={itemId} dictionary={dictionary} />
      </TabsContent>
      <TabsContent
        value="soldOut"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
      >
        <ItemSoldOutPanel
          item={item}
          dictionary={dictionary}
        />
      </TabsContent>
    </Tabs>
  );
}

export type { ItemEditorProps, ItemEditorTab };
export { ItemEditor };
