"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { ReactTable, Row } from "@tanstack/react-table";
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
import { ColumnResizeHandle } from "@/components/column-resize-handle";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnsManager } from "@/components/columns-manager";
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

/** Fixed width of the history column, which is not resizable. */
const HISTORY_COLUMN_WIDTH = 80;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["unit", "onHand", "history"]);

/** Columns that the columns manager can hide. */
const COLUMN_MANAGER_IDS = [
  "name",
  "unit",
  "onHand",
  "parQuantity",
  "reorderThreshold",
] as const;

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

/** One renderable editor row: the stock projection plus the overlay state. */
type ParLevelRowEntry = {
  row: InventoryStockRow;
  parQuantity: string;
  reorderThreshold: string;
  isDirty: boolean;
  isPartial: boolean;
  isInvalid: boolean;
  isRemoved: boolean;
  isErrorShown: boolean;
};

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a `useMemo` over the feature flags.
 */
type ParLevelsTableMeta = {
  dictionary: InventoryDictionary["parLevels"];
  localeTag: string;
  canUpdate: boolean;
  isSaving: boolean;
  onEdit: (
    rowId: string,
    field: keyof ParLevelInputValues,
    value: string
  ) => void;
  onHistory: (rowId: string) => void;
};

const features = tableFeatures({
  // Registered for `row.getVisibleCells()` / `table.getVisibleLeafColumns()`.
  columnVisibilityFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  tableMeta: {} as ParLevelsTableMeta,
});
const helper = createColumnHelper<typeof features, ParLevelRowEntry>();

/**
 * Column model driving widths and the resize interaction. The history
 * column only exists while the viewer holds `activity:read`, so the model
 * is built per flag.
 */
function buildTableColumns(canViewActivity: boolean) {
  return helper.columns([
    helper.display({
      id: "name",
      size: 220,
      minSize: 140,
      cell: ({ row, table }) => (
        <ParLevelNameCell
          entry={row.original}
          archivedLabel={table.options.meta!.dictionary.archived}
        />
      ),
    }),
    helper.display({
      id: "unit",
      size: 110,
      minSize: 90,
      cell: ({ row, table }) => (
        <span className="block truncate text-muted-foreground">
          {table.options.meta!.dictionary.units[row.original.row.baseUnit]}
        </span>
      ),
    }),
    helper.display({
      id: "onHand",
      size: 150,
      minSize: 110,
      cell: ({ row, table }) => (
        <span className="block truncate whitespace-nowrap tabular-nums">
          {formatQuantity(row.original.row.onHand, table.options.meta!.localeTag)}
        </span>
      ),
    }),
    helper.display({
      id: "parQuantity",
      size: 190,
      minSize: 150,
      cell: ({ row, table }) => (
        <ParLevelQuantityCell
          entry={row.original}
          meta={table.options.meta!}
          field="parQuantity"
        />
      ),
    }),
    helper.display({
      id: "reorderThreshold",
      size: 190,
      minSize: 150,
      cell: ({ row, table }) => (
        <ParLevelQuantityCell
          entry={row.original}
          meta={table.options.meta!}
          field="reorderThreshold"
        />
      ),
    }),
    ...(canViewActivity
      ? [
          helper.display({
            id: "history",
            enableResizing: false,
            // Always pinned to the end region; no pin control is offered.
            enablePinning: false,
            size: HISTORY_COLUMN_WIDTH,
            minSize: HISTORY_COLUMN_WIDTH,
            cell: ({ row, table }) => (
              <ParLevelHistoryCell
                entry={row.original}
                meta={table.options.meta!}
              />
            ),
          }),
        ]
      : []),
  ]);
}

function ParLevelNameCell({
  entry,
  archivedLabel,
}: {
  entry: ParLevelRowEntry;
  archivedLabel: string;
}) {
  return (
    <>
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
          {archivedLabel}
        </Badge>
      ) : null}
    </>
  );
}

function ParLevelQuantityCell({
  entry,
  meta,
  field,
}: {
  entry: ParLevelRowEntry;
  meta: ParLevelsTableMeta;
  field: keyof ParLevelInputValues;
}) {
  const { dictionary, canUpdate, isSaving, onEdit } = meta;
  const value = entry[field];
  const isValid = parseQuantityInput(value) !== null;
  // A partial row flags both inputs; an invalid one flags only the input
  // that fails to parse as a non-negative number.
  const showError =
    entry.isErrorShown &&
    (entry.isPartial || (entry.isInvalid && !isValid));

  return (
    <>
      <Input
        type="text"
        inputMode="decimal"
        className="tabular-nums"
        aria-label={`${dictionary.columns[field]} — ${entry.row.name}`}
        disabled={!canUpdate || isSaving}
        value={value}
        onChange={(event) => onEdit(entry.row.id, field, event.target.value)}
      />
      {showError ? (
        <p className="mt-1 text-xs text-destructive">
          {entry.isInvalid
            ? dictionary.rowError.invalidQuantity
            : dictionary.rowError.bothRequired}
        </p>
      ) : null}
    </>
  );
}

function ParLevelHistoryCell({
  entry,
  meta,
}: {
  entry: ParLevelRowEntry;
  meta: ParLevelsTableMeta;
}) {
  const { dictionary, onHistory } = meta;
  const label = formatTemplate(dictionary.history.open, {
    entity: entry.row.name,
  });

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={() => onHistory(entry.row.id)}
          />
        }
      >
        <HistoryIcon />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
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
  const direction = useDirection();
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
          isErrorShown:
            rowErrors.has(row.id) && (isPartial || isInvalid),
        };
      }),
    [visibleStock, effectiveValue, baseline, rowErrors],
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

  const headerLabels: Record<string, string> = { ...dictionary.columns };
  const tableColumns = React.useMemo(
    () => buildTableColumns(canViewActivity),
    [canViewActivity]
  );

  const table = useTable({
    features,
    columns: tableColumns,
    data: rows,
    getRowId: (entry) => entry.row.id,
    // The history column always lives in the end region (like the other
    // lists' actions column); the viewer without `activity:read` has no
    // history column to pin.
    initialState: canViewActivity
      ? { columnPinning: { start: [], end: ["history"] } }
      : undefined,
    // `onChange` commits widths while dragging for a live preview; the
    // direction inverts the drag delta at the source for RTL layouts.
    columnResizeMode: "onChange",
    columnResizeDirection: direction,
    meta: {
      dictionary,
      localeTag,
      canUpdate,
      isSaving: saveMutation.isPending,
      onEdit: setEdit,
      onHistory: setHistoryTargetId,
    },
  });

  const columnCount = table.getVisibleLeafColumns().length;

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
            <ColumnsManager
              label={dictionary.columnsManager.label}
              menuAlign={direction === "rtl" ? "start" : "end"}
              columns={COLUMN_MANAGER_IDS.map((id) => ({
                id,
                label: headerLabels[id],
                isVisible: table.getColumn(id)?.getIsVisible() ?? false,
                onToggle: (visible) =>
                  table.getColumn(id)?.toggleVisibility(visible),
              }))}
            />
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
        <Table
          className="table-fixed"
          style={{ width: `max(100%, ${table.getTotalSize()}px)` }}
        >
          <colgroup>
            {table.getHeaderGroups()[0]?.headers.map((header) => (
              <col key={header.id} style={{ width: header.column.getSize() }} />
            ))}
          </colgroup>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              {table.getHeaderGroups()[0]?.headers.map((header) => {
                const column = header.column;
                const pinned = column.getIsPinned();
                const isCentered = CENTERED_COLUMN_IDS.has(column.id);

                return (
                  <TableHead
                    key={header.id}
                    className={cn(
                      "bg-table-header",
                      isCentered ? "text-center" : "text-start",
                      // Pinned heads stick horizontally inside the sticky
                      // thead; unpinned heads only anchor the resize handle.
                      pinned ? "sticky z-10" : "relative",
                    )}
                    style={
                      pinned === "start"
                        ? { insetInlineStart: column.getStart("start") }
                        : pinned === "end"
                          ? { insetInlineEnd: column.getAfter("end") }
                          : undefined
                    }
                  >
                    <div
                      className={cn(
                        "flex min-w-0 items-center gap-1",
                        // Centered heads center their label; the pin menu
                        // anchors to the inline end independently (below).
                        column.getCanPin() && !isCentered
                          ? "justify-between"
                          : "justify-center",
                      )}
                    >
                      <span>{headerLabels[column.id]}</span>
                      {column.getCanPin() ? (
                        <div
                          className={cn(
                            isCentered &&
                              // Clears the inline-end resize handle strip.
                              "absolute inset-y-0 end-0 flex items-center pe-2.5",
                          )}
                        >
                          <ColumnPinMenu
                            label={formatTemplate(dictionary.pinColumn, {
                              column: headerLabels[column.id],
                            })}
                            menuAlign={direction === "rtl" ? "start" : "end"}
                            isPinned={column.getIsPinned()}
                            onPin={(position) => column.pin(position)}
                            pinToStartLabel={dictionary.pinToStart}
                            pinToEndLabel={dictionary.pinToEnd}
                            unpinLabel={dictionary.unpin}
                          />
                        </div>
                      ) : null}
                    </div>
                    {column.getCanResize() ? (
                      <ColumnResizeHandle
                        label={formatTemplate(dictionary.resizeColumn, {
                          column: headerLabels[column.id],
                        })}
                        direction={direction}
                        width={column.getSize()}
                        minWidth={column.columnDef.minSize ?? 0}
                        isResizing={column.getIsResizing()}
                        onStartResize={header.getResizeHandler()}
                        onResizeByStep={(step) =>
                          table.setColumnSizing((sizing) => ({
                            ...sizing,
                            [column.id]: Math.max(
                              column.columnDef.minSize ?? 0,
                              (sizing[column.id] ??
                                column.columnDef.size ??
                                0) + step,
                            ),
                          }))
                        }
                        onReset={() => column.resetSize()}
                      />
                    ) : null}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
                <TableRow key={`loading-${index}`} className="divide-x">
                  <TableCell colSpan={columnCount}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {getStockErrorStatus(error) !== null
                      ? dictionary.toasts.errors.forbidden
                      : dictionary.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : visibleStock.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? dictionary.emptyFiltered : dictionary.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <ParLevelRow key={row.id} row={row} table={table} />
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
              className="w-32"
              disabled={dirtyCount === 0 || saveMutation.isPending}
              onClick={discard}
            >
              {dictionary.footer.discard}
            </Button>
            <Button
              size="sm"
              className="w-32"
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

/**
 * Plain row renderer: the editor rows are name-ordered by the engine — no
 * drag ordering, no row selection.
 */
function ParLevelRow({
  row,
  table,
}: {
  row: Row<typeof features, ParLevelRowEntry>;
  table: ReactTable<typeof features, ParLevelRowEntry>;
}) {
  return (
    <TableRow className="divide-x bg-background">
      {row.getVisibleCells().map((cell) => {
        const pinned = cell.column.getIsPinned();

        return (
          <TableCell
            key={cell.id}
            className={cn(
              // Solid, row-inherited background so the sticky pinned cells
              // mask content scrolling beneath.
              "bg-inherit",
              CENTERED_COLUMN_IDS.has(cell.column.id) && "text-center",
              pinned && "sticky",
            )}
            style={
              pinned === "start"
                ? { insetInlineStart: cell.column.getStart("start") }
                : pinned === "end"
                  ? { insetInlineEnd: cell.column.getAfter("end") }
                  : undefined
            }
          >
            <table.FlexRender cell={cell} />
          </TableCell>
        );
      })}
    </TableRow>
  );
}

export type { ParLevelsEditorProps };
export { ParLevelsEditor };
