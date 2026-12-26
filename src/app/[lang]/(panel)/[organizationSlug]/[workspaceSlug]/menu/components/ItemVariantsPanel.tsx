"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EllipsisVerticalIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { useLocale } from "@/internalization/locale-context";
import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { formatMinorUnitsDeltaNumber } from "@/lib/format-money";
import { LinearLoading } from "@/components/linear-loading";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDirection } from "@/components/ui/direction";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { ItemVariant } from "../schemas/catalog-item-schema";
import {
  deleteItemVariant,
  getDeleteItemVariantErrorStatus,
  getItemVariants,
  getItemVariantsErrorStatus,
  getItemVariantsPath,
  getUpdateItemVariantErrorStatus,
  updateItemVariant,
} from "../services/catalog-item-service";
import type { DeleteItemVariantErrorStatus } from "../services/catalog-item-service";
import { VariantDialog } from "./VariantDialog";

type ItemVariantsPanelProps = {
  itemId: string;
  dictionary: MenuDictionary["items"];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
};

const LOADING_ROW_COUNT = 3;

/**
 * The variants tab of the item editor: position-ordered variant rows with
 * create/edit/delete. Deleting is a hard delete (the engine has no archive
 * for variants) and defaults can only be moved, never unset.
 */
function ItemVariantsPanel({
  itemId,
  dictionary,
  canCreate,
  canUpdate,
  canDelete,
}: ItemVariantsPanelProps) {
  const editor = dictionary.editor;
  const variants = editor.variants;
  const queryClient = useQueryClient();
  const { tag: localeTag } = useLocale();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const { activeWorkspace } = useActiveWorkspace();
  const currency = activeWorkspace?.currency ?? "";
  const minorUnits = activeWorkspace?.minorUnits ?? 2;

  const queryKey = React.useMemo(
    () => [getItemVariantsPath(itemId)],
    [itemId],
  );
  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => getItemVariants(itemId),
  });

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editVariant, setEditVariant] = React.useState<ItemVariant | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = React.useState<ItemVariant | null>(
    null,
  );

  const variantList = data?.variants ?? null;

  const deleteMutation = useMutation({
    mutationFn: (variantId: string) => deleteItemVariant(itemId, variantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(variants.toasts.deleted);
      setDeleteTarget(null);
    },
    onError: (deleteError) => {
      const status: DeleteItemVariantErrorStatus | null =
        getDeleteItemVariantErrorStatus(deleteError);

      if (status === 404) {
        toast.error(variants.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(variants.toasts.errors.forbidden);

        return;
      }

      toast.error(variants.toasts.errors.generic);
    },
  });

  const makeDefaultMutation = useMutation({
    mutationFn: (variantId: string) =>
      updateItemVariant(itemId, variantId, { isDefault: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(variants.toasts.defaultSet);
    },
    onError: (makeDefaultError) => {
      const status = getUpdateItemVariantErrorStatus(makeDefaultError);

      if (status === 404) {
        toast.error(variants.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(variants.toasts.errors.forbidden);

        return;
      }

      toast.error(variants.toasts.errors.generic);
    },
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2">
        {variantList !== null ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {variants.count.replace("{count}", String(variantList.length))}
          </span>
        ) : null}
        {canCreate ? (
          <Button
            size="sm"
            variant="outline"
            className="ms-auto"
            onClick={() => setIsCreateOpen(true)}
          >
            <PlusIcon />
            {variants.add}
          </Button>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        {isLoading ? <LinearLoading label={editor.loading} /> : null}
        <Table>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              <TableHead className="bg-table-header text-start">
                {variants.columns.name}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {currency
                  ? `${variants.columns.priceDelta} (${currency})`
                  : variants.columns.priceDelta}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {variants.columns.default}
              </TableHead>
              <TableHead className="w-24 bg-table-header text-center">
                {variants.columns.actions}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
                <TableRow key={`loading-${index}`} className="divide-x">
                  <TableCell colSpan={4}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {getItemVariantsErrorStatus(error) === 401 ||
                    getItemVariantsErrorStatus(error) === 403
                      ? variants.toasts.errors.forbidden
                      : variants.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : (variantList ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {variants.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              (variantList ?? []).map((variant) => (
                <TableRow key={variant.id} className="divide-x">
                  <TableCell>
                    <span className="truncate font-medium">
                      {variant.name}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="whitespace-nowrap tabular-nums">
                      {formatMinorUnitsDeltaNumber(
                        variant.priceDelta,
                        minorUnits,
                        localeTag,
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    {variant.isDefault ? (
                      <Badge>{variants.default}</Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-center">
                    {canUpdate || canDelete ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={variants.rowMenu.label}
                            />
                          }
                        >
                          <EllipsisVerticalIcon />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align={menuAlign} className="w-40">
                          {canUpdate ? (
                            <DropdownMenuItem
                              className="min-h-9"
                              onClick={() => setEditVariant(variant)}
                            >
                              <PencilIcon />
                              {variants.rowMenu.edit}
                            </DropdownMenuItem>
                          ) : null}
                          {canUpdate && !variant.isDefault ? (
                            <DropdownMenuItem
                              className="min-h-9"
                              disabled={makeDefaultMutation.isPending}
                              onClick={() =>
                                makeDefaultMutation.mutate(variant.id)
                              }
                            >
                              <StarIcon />
                              {variants.rowMenu.makeDefault}
                            </DropdownMenuItem>
                          ) : null}
                          {canDelete ? (
                            <DropdownMenuItem
                              className="min-h-9"
                              variant="destructive"
                              onClick={() => setDeleteTarget(variant)}
                            >
                              <Trash2Icon />
                              {variants.rowMenu.delete}
                            </DropdownMenuItem>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <VariantDialog
        open={isCreateOpen || editVariant !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditVariant(null);
          }
        }}
        itemId={itemId}
        variant={editVariant}
        workspaceCurrency={currency}
        workspaceMinorUnits={minorUnits}
        dictionary={dictionary}
      />
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>{variants.deleteDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {variants.deleteDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              {variants.deleteDialog.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() =>
                deleteTarget && deleteMutation.mutate(deleteTarget.id)
              }
            >
              {deleteMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <Trash2Icon />
              )}
              {variants.deleteDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export type { ItemVariantsPanelProps };
export { ItemVariantsPanel };
