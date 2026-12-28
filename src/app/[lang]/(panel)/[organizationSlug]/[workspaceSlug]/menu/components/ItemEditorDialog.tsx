"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  CATALOG_ITEMS_PATH,
  getMenuItemById,
} from "../services/catalog-item-service";
import { ItemEditor } from "./ItemEditor";
import type { ItemEditorTab } from "./ItemEditor";

type ItemEditorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The item to edit, or `null` while no row action has chosen a target. */
  itemId: string | null;
  /** The editor tab the opened editor starts on. */
  tab: ItemEditorTab;
  dictionary: MenuDictionary["items"];
};

/**
 * Full-management dialog for a menu item. The item query shares the
 * editor's cache key, so the title resolves from the same request the
 * editor body makes — no extra fetch. The header carries the item's
 * history button, stacking the activity dialog on top of the editor.
 */
function ItemEditorDialog({
  open,
  onOpenChange,
  itemId,
  tab,
  dictionary,
}: ItemEditorDialogProps) {
  const editor = dictionary.editor;
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false);

  const { data, isSuccess } = useQuery({
    queryKey: [CATALOG_ITEMS_PATH, itemId],
    queryFn: () => getMenuItemById(itemId!),
    enabled: open && itemId !== null,
  });

  const itemName = data?.item?.name ?? null;
  const canViewActivity = itemId !== null && canWorkspace("activity:read");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* `sm:max-w` is overridden explicitly: the DialogContent base class
          sets `sm:max-w-md`, which tailwind-merge cannot dedupe against a
          `w-*` override. */}
      <DialogContent className="flex min-h-[min(32rem,80dvh)] max-h-[min(90dvh,48rem)] w-full sm:max-w-[min(42rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="flex-row items-center gap-2 border-b px-6 py-4">
          <DialogTitle className="me-auto">
            {itemName ?? (isSuccess ? editor.notFound : editor.loading)}
          </DialogTitle>
          {canViewActivity ? (
            <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
          ) : null}
        </DialogHeader>
        {itemId ? (
          <div className="flex min-h-0 flex-1 flex-col p-4">
            <ItemEditor
              itemId={itemId}
              dictionary={dictionary}
              defaultTab={tab}
            />
          </div>
        ) : null}
      </DialogContent>
      {itemId ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="menu_item"
          entityId={itemId}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { ItemEditorDialogProps };
export { ItemEditorDialog };
