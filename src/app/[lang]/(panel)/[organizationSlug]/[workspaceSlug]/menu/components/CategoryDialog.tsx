"use client";

import { useState } from "react";
import { HistoryIcon } from "lucide-react";

import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useDictionary } from "@/services/dictionary-context";
import { ActivityDialog } from "@/components/activity-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import type { CatalogCategory } from "../schemas/catalog-category-schema";
import { CategoryForm } from "./CategoryForm";
import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";

type CategoryDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The category to edit, or `null` to create a new one. */
  category: CatalogCategory | null;
  dictionary: MenuDictionary["categories"];
};

/**
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
 * In edit mode a history button stacks the category's activity dialog on top
 * of the form — the create mode has no id yet, so there is no history.
 */
function CategoryDialog({
  open,
  onOpenChange,
  category,
  dictionary,
}: CategoryDialogProps) {
  const { canWorkspace } = usePermissions();
  const { activity: activityDictionary } = useDictionary();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const canViewActivity = category !== null && canWorkspace("activity:read");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {category ? dictionary.form.editTitle : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <CategoryForm
          category={category}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
          footerLeading={
            canViewActivity ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={activityDictionary.open}
                      onClick={() => setIsHistoryOpen(true)}
                    />
                  }
                >
                  <HistoryIcon />
                </TooltipTrigger>
                <TooltipContent>{activityDictionary.open}</TooltipContent>
              </Tooltip>
            ) : undefined
          }
        />
      </DialogContent>
      {category ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="catalog_category"
          entityId={category.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { CategoryDialogProps };
export { CategoryDialog };
