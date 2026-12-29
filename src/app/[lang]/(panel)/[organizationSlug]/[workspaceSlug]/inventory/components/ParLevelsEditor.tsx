"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  HistoryIcon,
  Loader2Icon,
  RefreshCwIcon,
  SaveIcon,
  Trash2Icon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { useLocale } from "@/internalization/locale-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { cn } from "@/lib/utils";
import { LinearLoading } from "@/components/linear-loading";
import { formatTemplate } from "@/lib/format-template";
import { ActivityDialog } from "@/components/activity-dialog";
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import type { InventoryStockRow } from "../schemas/inventory-stock-schema";
import type { ParLevelInputValues } from "../schemas/inventory-par-level-schema";
import {
  INVENTORY_PAR_LEVELS_PATH,
  getReplaceParLevelsErrorStatus,
  replaceParLevels,
} from "../services/inventory-par-level-service";
import {
  INVENTORY_STOCK_PATH,
  getStock,
  getStockErrorStatus,
} from "../services/inventory-stock-service";

type ParLevelsEditorProps = {
  dictionary: InventoryDictionary["parLevels"];
} & React.ComponentProps<"div">;

const LOADING_ROW_COUNT = 5;

/**
 * Fractional base-unit quantities (grams of flour) stay readable.
 */
function formatQuantity(value: number, localeTag: string): string {
  return new Intl.NumberFormat(localeTag, {
    maximumFractionDigits: 4,
  }).format(value);
}

/**
 * Parses an editor quantity input: empty is "no value", anything else must
 * resolve to a finite non-negative number (ledger quantities, not money —
 * no minor-unit arithmetic).
 */
function parseQuantityInput(value: string): number | null {
  const trimmed = value.trim();

  if (trimmed === "") return null;

  const parsed = Number(trimmed);

  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * The par-level editor. Rows come from the shared stock projection (the
 * same `[INVENTORY_STOCK_PATH, "all"]` cache entry the stock page reads —
 * one fetch serves both), which embeds each ingredient's name, base unit,
 * on-hand balance and current par row. Editing is a sparse overlay on top
 * of that baseline; saving PUTs the **whole state** — every row with a
 * level, changed or not — because the engine deletes any par row absent
 * from the body.
 */
function ParLevelsEditor({
  dictionary,
  className,
  ...props
}: ParLevelsEditorProps) {
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const { tag: localeTag } = useLocale();
  const [searchQuery, setSearchQuery] = React.useState("");
  // Sparse overlay of in-progress inputs, keyed by the ingredient id.
  const [edits, setEdits] = React.useState<
    Record<string, Partial<ParLevelInputValues>>
  >({});
  // Rows the last failed save attempt flagged (partial or invalid inputs).
  const [rowErrors, setRowErrors] = React.useState<Set<string>>(new Set());
  const [isRemovalConfirmOpen, setIsRemovalConfirmOpen] = React.useState(false);
  // The row whose par-level history is open (the ingredient id is the
  // engine's audit anchor for `par_level` rows).
  const [historyTargetId, setHistoryTargetId] = React.useState<string | null>(
    null
  );

  const canUpdate = canWorkspace("inventory:ingredient:update");
  const canViewActivity = canWorkspace("activity:read");

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchStock,
  } = useQuery({
    // Shared with the stock page's "all" entry — one fetch serves both.
    queryKey: [INVENTORY_STOCK_PATH, "all"],
    queryFn: () => getStock(),
  });

  const stock = data?.stock ?? null;

  // The baseline strings the sparse overlay compares against. Both fields
  // of a level are required on the wire, so the baseline always has both.
  const baseline = React.useMemo(() => {
    const map: Record<string, ParLevelInputValues> = {};

    for (const row of stock ?? []) {
      map[row.id] = {
        parQuantity: row.parQuantity === null ? "" : String(row.parQuantity),
        reorderThreshold:
          row.reorderThreshold === null ? "" : String(row.reorderThreshold),
      };
    }

    return map;
  }, [stock]);

  const effectiveValue = React.useCallback(
    (row: InventoryStockRow, field: keyof ParLevelInputValues): string =>
      edits[row.id]?.[field] ?? baseline[row.id]?.[field] ?? "",
    [edits, baseline],
  );

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = search !== "";

  const visibleStock = React.useMemo(() => {
    if (stock === null) return [];

    if (!search) return stock;

    return stock.filter((row) => row.name.toLowerCase().includes(search));
  }, [stock, search]);

  const hasLevel = (parQuantity: string, reorderThreshold: string) =>
    parQuantity.trim() !== "" || reorderThreshold.trim() !== "";

  const rows = React.useMemo(
    () =>
      visibleStock.map((row) => {
        const parQuantity = effectiveValue(row, "parQuantity");
        const reorderThreshold = effectiveValue(row, "reorderThreshold");
        const base = baseline[row.id] ?? {
          parQuantity: "",
          reorderThreshold: "",
        };
        const isDirty =
          parQuantity !== base.parQuantity ||
          reorderThreshold !== base.reorderThreshold;
        const parParsed = parseQuantityInput(parQuantity);
        const thresholdParsed = parseQuantityInput(reorderThreshold);
        const isPartial =
          hasLevel(parQuantity, reorderThreshold) &&
          (parQuantity.trim() === "" || reorderThreshold.trim() === "");
        const isInvalid =
          (parQuantity.trim() !== "" && parParsed === null) ||
          (reorderThreshold.trim() !== "" && thresholdParsed === null);
        const isRemoved =
          isDirty &&
          parQuantity.trim() === "" &&
          reorderThreshold.trim() === "" &&
          hasLevel(base.parQuantity, base.reorderThreshold);

        return {
          row,
          parQuantity,
          reorderThreshold,
          isDirty,
          isPartial,
          isInvalid,
          isRemoved,
        };
      }),
    [visibleStock, effectiveValue, baseline],
  );

  const dirtyCount = rows.filter((entry) => entry.isDirty).length;
  const removalCount = rows.filter((entry) => entry.isRemoved).length;
  const hasBlockingRows = rows.some(
    (entry) => entry.isPartial || entry.isInvalid
  );

  const saveMutation = useMutation({
    mutationFn: () => {
      // The full state: every row carrying a level, changed or not —
      // absent rows are deleted by the engine.
      const levels = rows
        .filter(
          (entry) =>
            entry.parQuantity.trim() !== "" &&
            entry.reorderThreshold.trim() !== ""
        )
        .map((entry) => ({
          ingredientId: entry.row.id,
          parQuantity: parseQuantityInput(entry.parQuantity)!,
          reorderThreshold: parseQuantityInput(entry.reorderThreshold)!,
        }));

      return replaceParLevels({ levels });
    },
    onSuccess: () => {
      // Both the projection and the par-level list reflect the new config;
      // the path key prefix also covers the stock page's below-par entry.
      queryClient.invalidateQueries({ queryKey: [INVENTORY_STOCK_PATH] });
      queryClient.invalidateQueries({ queryKey: [INVENTORY_PAR_LEVELS_PATH] });

      toast.success(dictionary.toasts.saved);

      setEdits({});
      setRowErrors(new Set());
      setIsRemovalConfirmOpen(false);
    },
    onError: (saveError) => {
      setIsRemovalConfirmOpen(false);

      const status = getReplaceParLevelsErrorStatus(saveError);

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const setEdit = (
    rowId: string,
    field: keyof ParLevelInputValues,
    value: string
  ) => {
    setEdits((current) => {
      const next = { ...current, [rowId]: { ...current[rowId], [field]: value } };

      return next;
    });
    // Editing a row clears its save-attempt error flag.
    setRowErrors((current) => {
      if (!current.has(rowId)) return current;

      const next = new Set(current);

      next.delete(rowId);

      return next;
    });
  };

  const discard = () => {
    setEdits({});
    setRowErrors(new Set());
  };

  const requestSave = () => {
    if (hasBlockingRows) {
      setRowErrors(
        new Set(
          rows
            .filter((entry) => entry.isPartial || entry.isInvalid)
            .map((entry) => entry.row.id)
        )
      );

      return;
    }

    if (removalCount > 0) {
      setIsRemovalConfirmOpen(true);

      return;
    }

    saveMutation.mutate();
  };

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}
      {...props}
    >
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
        {stock !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {stock.length}
          </Badge>
        ) : null}
      </div>
      <p className="max-w-2xl text-sm text-muted-foreground">
        {dictionary.description}
      </p>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <div className="me-auto flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={dictionary.reload}
                    disabled={isFetching}
                    onClick={() => refetchStock()}
                  />
                }
              >
                <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
              </TooltipTrigger>
              <TooltipContent>{dictionary.reload}</TooltipContent>
            </Tooltip>
          </div>
          <InputGroup className="w-full sm:w-64">
            <InputGroupInput
              type="search"
              disabled={isLoading}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={dictionary.search.label}
              aria-label={dictionary.search.label}
            />
            <InputGroupAddon align="inline-start">
              <IoIosSearch className="size-5" />
            </InputGroupAddon>
          </InputGroup>
        </div>
        {/* Also shown for background refetches (reload button,
            invalidations), where `isLoading` alone stays false. */}
        {isLoading || isFetching ? (
          <LinearLoading label={dictionary.loading} />
        ) : null}
        <Table className="table-fixed">
          <colgroup>
            <col style={{ width: "34%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "19%" }} />
            <col style={{ width: "19%" }} />
            {canViewActivity ? (
              <col style={{ width: "56px" }} />
            ) : null}
          </colgroup>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              <TableHead className="bg-table-header text-start">
                {dictionary.columns.name}
              </TableHead>
              <TableHead className="bg-table-header text-center">
                {dictionary.columns.unit}
              </TableHead>
              <TableHead className="bg-table-header text-center">
                {dictionary.columns.onHand}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {dictionary.columns.parQuantity}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {dictionary.columns.reorderThreshold}
              </TableHead>
              {canViewActivity ? (
                <TableHead className="bg-table-header text-center">
                  {dictionary.columns.history}
                </TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
                <TableRow key={`loading-${index}`} className="divide-x">
                  <TableCell colSpan={canViewActivity ? 6 : 5}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell
                  colSpan={canViewActivity ? 6 : 5}
                  className="h-24 text-center"
                >
                  <span className="text-sm text-muted-foreground">
                    {getStockErrorStatus(error) !== null
                      ? dictionary.toasts.errors.forbidden
                      : dictionary.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : visibleStock.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canViewActivity ? 6 : 5}
                  className="h-24 text-center"
                >
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? dictionary.emptyFiltered : dictionary.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((entry) => (
                <ParLevelRow
                  key={entry.row.id}
                  entry={entry}
                  dictionary={dictionary}
                  localeTag={localeTag}
                  canUpdate={canUpdate}
                  canViewActivity={canViewActivity}
                  isErrorShown={
                    rowErrors.has(entry.row.id) &&
                    (entry.isPartial || entry.isInvalid)
                  }
                  isSaving={saveMutation.isPending}
                  onEdit={setEdit}
                  onHistory={() => setHistoryTargetId(entry.row.id)}
                />
              ))
            )}
          </TableBody>
        </Table>
        {canUpdate ? (
          <div className="flex flex-wrap items-center gap-2 border-t px-3 py-2">
            {dirtyCount > 0 ? (
              <span className="me-auto text-sm text-muted-foreground tabular-nums">
                {formatTemplate(dictionary.footer.unsaved, {
                  count: String(dirtyCount),
                })}
                {removalCount > 0
                  ? ` · ${formatTemplate(dictionary.footer.removals, {
                      count: String(removalCount),
                    })}`
                  : null}
              </span>
            ) : (
              <span className="me-auto" />
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={dirtyCount === 0 || saveMutation.isPending}
              onClick={discard}
            >
              {dictionary.footer.discard}
            </Button>
            <Button
              size="sm"
              disabled={dirtyCount === 0 || saveMutation.isPending}
              onClick={requestSave}
            >
              {saveMutation.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
              {dictionary.footer.save}
            </Button>
          </div>
        ) : null}
      </div>
      {historyTargetId !== null ? (
        <ActivityDialog
          open={historyTargetId !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTargetId(null);
          }}
          entityType="par_level"
          entityId={historyTargetId}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
      <AlertDialog
        open={isRemovalConfirmOpen}
        onOpenChange={setIsRemovalConfirmOpen}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>{dictionary.removalDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {formatTemplate(dictionary.removalDialog.description, {
                count: String(removalCount),
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saveMutation.isPending}>
              {dictionary.removalDialog.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <Trash2Icon />
              )}
              {dictionary.removalDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type ParLevelRowEntry = {
  row: InventoryStockRow;
  parQuantity: string;
  reorderThreshold: string;
  isDirty: boolean;
  isPartial: boolean;
  isInvalid: boolean;
  isRemoved: boolean;
};

type ParLevelRowProps = {
  entry: ParLevelRowEntry;
  dictionary: InventoryDictionary["parLevels"];
  localeTag: string;
  canUpdate: boolean;
  canViewActivity: boolean;
  isErrorShown: boolean;
  isSaving: boolean;
  onEdit: (
    rowId: string,
    field: keyof ParLevelInputValues,
    value: string
  ) => void;
  onHistory: () => void;
};

/**
 * Plain row renderer: the editor rows are name-ordered by the engine — no
 * drag ordering, no row selection.
 */
function ParLevelRow({
  entry,
  dictionary,
  localeTag,
  canUpdate,
  canViewActivity,
  isErrorShown,
  isSaving,
  onEdit,
  onHistory,
}: ParLevelRowProps) {
  const rowError = isErrorShown
    ? entry.isInvalid
      ? dictionary.rowError.invalidQuantity
      : entry.isPartial
        ? dictionary.rowError.bothRequired
        : null
    : null;
  const isParQuantityValid = parseQuantityInput(entry.parQuantity) !== null;
  const isThresholdValid =
    parseQuantityInput(entry.reorderThreshold) !== null;

  return (
    <TableRow className="divide-x bg-background">
      <TableCell>
        <span
          className={cn(
            "block truncate font-medium",
            !entry.row.isActive && "text-muted-foreground",
          )}
        >
          {entry.row.name}
        </span>
        {!entry.row.isActive ? (
          <Badge variant="outline" className="mt-1">
            {dictionary.archived}
          </Badge>
        ) : null}
      </TableCell>
      <TableCell className="text-center text-muted-foreground">
        {dictionary.units[entry.row.baseUnit]}
      </TableCell>
      <TableCell className="text-center">
        <span className="block truncate whitespace-nowrap tabular-nums">
          {formatQuantity(entry.row.onHand, localeTag)}
        </span>
      </TableCell>
      <TableCell>
        <Input
          type="text"
          inputMode="decimal"
          className="tabular-nums"
          aria-label={`${dictionary.columns.parQuantity} — ${entry.row.name}`}
          disabled={!canUpdate || isSaving}
          value={entry.parQuantity}
          onChange={(event) =>
            onEdit(entry.row.id, "parQuantity", event.target.value)
          }
        />
        {/* A partial row flags both inputs; an invalid one flags only the
            input that fails to parse as a non-negative number. */}
        {rowError &&
        (entry.isPartial || (entry.isInvalid && !isParQuantityValid)) ? (
          <p className="mt-1 text-xs text-destructive">{rowError}</p>
        ) : null}
      </TableCell>
      <TableCell>
        <Input
          type="text"
          inputMode="decimal"
          className="tabular-nums"
          aria-label={`${dictionary.columns.reorderThreshold} — ${entry.row.name}`}
          disabled={!canUpdate || isSaving}
          value={entry.reorderThreshold}
          onChange={(event) =>
            onEdit(entry.row.id, "reorderThreshold", event.target.value)
          }
        />
        {rowError &&
        (entry.isPartial || (entry.isInvalid && !isThresholdValid)) ? (
          <p className="mt-1 text-xs text-destructive">{rowError}</p>
        ) : null}
      </TableCell>
      {canViewActivity ? (
        <TableCell className="text-center">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={formatTemplate(dictionary.history.open, {
                    entity: entry.row.name,
                  })}
                  onClick={onHistory}
                />
              }
            >
              <HistoryIcon />
            </TooltipTrigger>
            <TooltipContent>
              {formatTemplate(dictionary.history.open, {
                entity: entry.row.name,
              })}
            </TooltipContent>
          </Tooltip>
        </TableCell>
      ) : null}
    </TableRow>
  );
}

export type { ParLevelsEditorProps };
export { ParLevelsEditor };
