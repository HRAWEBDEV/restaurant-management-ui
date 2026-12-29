"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import type { InventoryRecipe } from "../schemas/inventory-recipe-schema";
import {
  INVENTORY_RECIPES_PATH,
  getRecipe,
  getRecipeErrorStatus,
} from "../services/inventory-recipe-service";
import { RecipeForm } from "./RecipeForm";

type RecipeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The recipe summary to revise (the list row), or `null` to create a new
   * one. The revision form is hydrated from the engine's detail read — the
   * summary carries no lines.
   */
  recipe: InventoryRecipe | null;
  dictionary: InventoryDictionary["recipes"];
};

/**
 * Create/revise dialog. The revise form reads the addressed version with
 * its lines before it renders; the create form renders immediately. A
 * history button stacks the recipe's activity dialog on top of the form —
 * create mode has no id yet, so there is no history.
 */
function RecipeDialog({
  open,
  onOpenChange,
  recipe,
  dictionary,
}: RecipeDialogProps) {
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const isReviseMode = recipe !== null;
  const canViewActivity = recipe !== null && canWorkspace("activity:read");

  const detailQuery = useQuery({
    queryKey: [INVENTORY_RECIPES_PATH, recipe?.id],
    queryFn: () => getRecipe(recipe!.id),
    enabled: isReviseMode && open,
  });

  const detailErrorStatus = detailQuery.isError
    ? getRecipeErrorStatus(detailQuery.error)
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,44rem)] w-[min(40rem,100%)] sm:max-w-[min(40rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {isReviseMode
              ? dictionary.form.reviseTitle
              : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        {!isReviseMode ? (
          <RecipeForm
            recipe={null}
            dictionary={dictionary}
            onSuccess={() => onOpenChange(false)}
          />
        ) : detailQuery.isPending ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <Spinner />
          </div>
        ) : detailQuery.isError ? (
          <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
            {detailErrorStatus === 401 || detailErrorStatus === 403
              ? dictionary.toasts.errors.forbidden
              : dictionary.toasts.errors.generic}
          </div>
        ) : detailQuery.data?.recipe ? (
          <RecipeForm
            key={detailQuery.data.recipe.id}
            recipe={detailQuery.data.recipe}
            dictionary={dictionary}
            onSuccess={() => onOpenChange(false)}
            footerLeading={
              canViewActivity ? (
                <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
              ) : undefined
            }
          />
        ) : (
          <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
            {dictionary.toasts.errors.notFound}
          </div>
        )}
      </DialogContent>
      {recipe && canViewActivity ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="recipe"
          entityId={recipe.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { RecipeDialogProps };
export { RecipeDialog };
