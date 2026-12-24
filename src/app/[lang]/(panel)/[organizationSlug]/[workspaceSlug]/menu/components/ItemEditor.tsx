"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightIcon, ChevronLeftIcon } from "lucide-react";
import { useDirection } from "@/components/ui/direction";
import { useRouter } from "next/navigation";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { LinearLoading } from "@/components/linear-loading";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import type { MenuItem } from "../schemas/catalog-item-schema";
import {
  CATALOG_ITEMS_PATH,
  getMenuItemById,
} from "../services/catalog-item-service";
import { ItemForm } from "./ItemForm";
import { ItemVariantsPanel } from "./ItemVariantsPanel";
import { ItemModifierGroupsPanel } from "./ItemModifierGroupsPanel";
import { ItemAvailabilityPanel } from "./ItemAvailabilityPanel";
import { ItemSoldOutPanel } from "./ItemSoldOutPanel";

type ItemEditorProps = {
  itemId: string;
  dictionary: MenuDictionary["items"];
  /** The locale-prefixed path of the items list (back navigation). */
  itemsPath: string;
};

/**
 * The item editor page body: the item's full configuration across tabs —
 * basics (shared with the create/edit dialog form), variants, attached
 * modifier groups, availability windows, and the 86 (sold-out) switch.
 */
function ItemEditor({ itemId, dictionary, itemsPath }: ItemEditorProps) {
  const editor = dictionary.editor;
  const router = useRouter();
  const direction = useDirection();
  const { canWorkspace } = usePermissions();
  const { activeWorkspace } = useActiveWorkspace();
  const currency = activeWorkspace?.currency ?? "";
  const minorUnits = activeWorkspace?.minorUnits ?? 2;

  const queryKey = React.useMemo(
    () => [CATALOG_ITEMS_PATH, itemId],
    [itemId],
  );
  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => getMenuItemById(itemId),
  });

  const item: MenuItem | null = data?.item ?? null;

  const backIcon = direction === "rtl" ? (
    <ChevronLeftIcon />
  ) : (
    <ArrowRightIcon />
  );

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <LinearLoading label={editor.loading} />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
        <p className="text-sm text-muted-foreground">{editor.notFound}</p>
        <Button variant="outline" size="sm" onClick={() => router.push(itemsPath)}>
          {backIcon}
          {editor.back}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={editor.back}
                onClick={() => router.push(itemsPath)}
              />
            }
          >
            {backIcon}
          </TooltipTrigger>
          <TooltipContent>{editor.back}</TooltipContent>
        </Tooltip>
        <h2 className="text-lg font-semibold">{item.name}</h2>
      </div>
      <Tabs defaultValue="basics" className="flex min-h-0 flex-1 flex-col gap-0">
        <TabsList className="shrink-0 justify-start rounded-none border-b px-0">
          <TabsTrigger value="basics">{editor.tabs.basics}</TabsTrigger>
          <TabsTrigger value="variants">{editor.tabs.variants}</TabsTrigger>
          <TabsTrigger value="modifierGroups">
            {editor.tabs.modifierGroups}
          </TabsTrigger>
          <TabsTrigger value="availability">
            {editor.tabs.availability}
          </TabsTrigger>
          <TabsTrigger value="soldOut">{editor.tabs.soldOut}</TabsTrigger>
        </TabsList>
        <TabsContent
          value="basics"
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-md border p-4"
        >
          <ItemForm
            item={item}
            dictionary={dictionary}
            workspaceCurrency={currency}
            workspaceMinorUnits={minorUnits}
          />
        </TabsContent>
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
    </div>
  );
}

export type { ItemEditorProps };
export { ItemEditor };
