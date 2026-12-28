"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  rowSelectionFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { ReactTable, Row, RowSelectionState } from "@tanstack/react-table";
import { RefreshCwIcon } from "lucide-react";
import { IoIosSearch } from "react-icons/io";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { useLocale } from "@/internalization/locale-context";
import { cn } from "@/lib/utils";
import { LinearLoading } from "@/components/linear-loading";
import { formatTemplate } from "@/lib/format-template";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDirection } from "@/components/ui/direction";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";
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
import {
  INVENTORY_STOCK_PATH,
  getStock,
  getStockErrorStatus,
} from "../services/inventory-stock-service";
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";

type StockListProps = {
  dictionary: InventoryDictionary["stock"];
} & React.ComponentProps<"div">;

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide. */
const COLUMN_MANAGER_IDS = [
  "name",
  "onHand",
  "parQuantity",
  "reorderThreshold",
  "state",
] as const;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["state"]);

/** Fractional base-unit quantities (grams of flour) stay readable. */
function formatQuantity(value: number, localeTag: string): string {
  return new Intl.NumberFormat(localeTag, {
    maximumFractionDigits: 4,
  }).format(value);
}

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type StockTableMeta = {
  list: InventoryDictionary["stock"]["list"];
  units: InventoryDictionary["stock"]["units"];
  localeTag: string;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as StockTableMeta,
});
const helper = createColumnHelper<typeof features, InventoryStockRow>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The list is read-only — no actions column, no drag ordering.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "name",
    size: 220,
    minSize: 140,
    cell: ({ row }) => <StockNameCell row={row.original} />,
  }),
  helper.display({
    id: "onHand",
    size: 160,
    minSize: 120,
    cell: ({ row, table }) => (
      <StockQuantityCell
        value={row.original.onHand}
        unit={row.original.baseUnit}
        units={table.options.meta!.units}
        localeTag={table.options.meta!.localeTag}
      />
    ),
  }),
  helper.display({
    id: "parQuantity",
    size: 140,
    minSize: 110,
    cell: ({ row, table }) => (
      <StockOptionalQuantityCell
        value={row.original.parQuantity}
        unit={row.original.baseUnit}
        list={table.options.meta!.list}
        units={table.options.meta!.units}
        localeTag={table.options.meta!.localeTag}
      />
    ),
  }),
  helper.display({
    id: "reorderThreshold",
    size: 150,
    minSize: 110,
    cell: ({ row, table }) => (
      <StockOptionalQuantityCell
        value={row.original.reorderThreshold}
        unit={row.original.baseUnit}
        list={table.options.meta!.list}
        units={table.options.meta!.units}
        localeTag={table.options.meta!.localeTag}
      />
    ),
  }),
  helper.display({
    id: "state",
    enableResizing: false,
    size: 110,
    minSize: 90,
    cell: ({ row, table }) => (
      <StockStateCell row={row.original} list={table.options.meta!.list} />
    ),
  }),
]);

function StockNameCell({ row }: { row: InventoryStockRow }) {
  return (
    <span className={cn("truncate font-medium", !row.isActive && "text-muted-foreground")}>
      {row.name}
    </span>
  );
}

function StockQuantityCell({
  value,
  unit,
  units,
  localeTag,
}: {
  value: number;
  unit: InventoryStockRow["baseUnit"];
  units: InventoryDictionary["stock"]["units"];
  localeTag: string;
}) {
  return (
    <span className="block truncate whitespace-nowrap tabular-nums">
      {formatQuantity(value, localeTag)}
      <span className="ms-1 text-muted-foreground">{units[unit]}</span>
    </span>
  );
}

function StockOptionalQuantityCell({
  value,
  unit,
  list,
  units,
  localeTag,
}: {
  value: number | null;
  unit: InventoryStockRow["baseUnit"];
  list: InventoryDictionary["stock"]["list"];
  units: InventoryDictionary["stock"]["units"];
  localeTag: string;
}) {
  return value === null ? (
    <span className="block truncate text-muted-foreground">{list.noPar}</span>
  ) : (
    <StockQuantityCell
      value={value}
      unit={unit}
      units={units}
      localeTag={localeTag}
    />
  );
}

function StockStateCell({
  row,
  list,
}: {
  row: InventoryStockRow;
  list: InventoryDictionary["stock"]["list"];
}) {
  return row.isActive ? (
    <Badge variant="secondary">{list.active}</Badge>
  ) : (
    <Badge variant="outline">{list.archived}</Badge>
  );
}

function StockList({ dictionary, className, ...props }: StockListProps) {
  const list = dictionary.list;
  const { tag: localeTag } = useLocale();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [searchQuery, setSearchQuery] = React.useState("");
  const [belowParOnly, setBelowParOnly] = React.useState(false);
  // TanStack row selection, keyed by the stable row (stock row) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  // The below-par toggle switches between two server filters, so each
  // keeps its own cache entry under the shared path key.
  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchStock,
  } = useQuery({
    queryKey: [INVENTORY_STOCK_PATH, belowParOnly ? "belowPar" : "all"],
    queryFn: () => getStock({ belowPar: belowParOnly ? true : undefined }),
  });

  const stock = data?.stock ?? null;

  const firstErrorStatus = isError ? getStockErrorStatus(error) : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = search !== "";

  const visibleStock = React.useMemo(() => {
    if (stock === null) return [];

    if (!search) return stock;

    return stock.filter((row) => row.name.toLowerCase().includes(search));
  }, [stock, search]);

  const headerLabels: Record<string, string> = { ...list.columns };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleStock,
    getRowId: (row) => row.id,
    // Click-to-select rows, owned as controlled state so selections survive
    // refetches (rows keyed by the stable `getRowId`).
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    // `onChange` commits widths while dragging for a live preview; the
    // direction inverts the drag delta at the source for RTL layouts.
    columnResizeMode: "onChange",
    columnResizeDirection: direction,
    meta: {
      list,
      units: dictionary.units,
      localeTag,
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
      {/* Movement-type legend: the ledger itself has no read endpoint, so
          the types are documentation, not data. */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">
          {`${dictionary.legend.label}:`}
        </span>
        {(
          [
            dictionary.legend.receipt,
            dictionary.legend.depletion,
            dictionary.legend.waste,
            dictionary.legend.countAdjustment,
            dictionary.legend.manualAdjustment,
          ] as const
        ).map((label) => (
          <Badge key={label} variant="outline">
            {label}
          </Badge>
        ))}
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
                    aria-label={list.reload}
                    disabled={isFetching}
                    onClick={() => refetchStock()}
                  />
                }
              >
                <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
              </TooltipTrigger>
              <TooltipContent>{list.reload}</TooltipContent>
            </Tooltip>
            <ColumnsManager
              label={list.columnsManager.label}
              menuAlign={menuAlign}
              columns={COLUMN_MANAGER_IDS.map((id) => ({
                id,
                label: headerLabels[id],
                isVisible: table.getColumn(id)?.getIsVisible() ?? false,
                onToggle: (visible) =>
                  table.getColumn(id)?.toggleVisibility(visible),
              }))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={belowParOnly}
              onCheckedChange={setBelowParOnly}
              disabled={isLoading}
              aria-label={dictionary.belowPar}
            />
            {dictionary.belowPar}
          </label>
          <InputGroup className="w-full sm:w-64">
            <InputGroupInput
              type="search"
              disabled={isLoading}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={list.search.label}
              aria-label={list.search.label}
            />
            <InputGroupAddon align="inline-start">
              <IoIosSearch className="size-5" />
            </InputGroupAddon>
          </InputGroup>
        </div>
        {/* Also shown for background refetches (reload button, toggle
            switch, invalidations), where `isLoading` alone stays false. */}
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
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="divide-x">
                {headerGroup.headers.map((header) => {
                  const column = header.column;
                  const pinned = column.getIsPinned();

                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        "bg-table-header",
                        CENTERED_COLUMN_IDS.has(column.id)
                          ? "text-center"
                          : "text-start",
                        // Pinned heads stick horizontally inside the sticky
                        // thead; center heads only anchor the resize handle.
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
                          column.getCanPin() && !CENTERED_COLUMN_IDS.has(column.id)
                            ? "justify-between"
                            : "justify-center",
                        )}
                      >
                        <span>{headerLabels[column.id]}</span>
                        {column.getCanPin() ? (
                          <div
                            className={cn(
                              CENTERED_COLUMN_IDS.has(column.id) &&
                                // Clears the inline-end resize handle strip.
                                "absolute inset-y-0 end-0 flex items-center pe-2.5",
                            )}
                          >
                            <ColumnPinMenu
                              label={formatTemplate(list.pinColumn, {
                                column: headerLabels[column.id],
                              })}
                              menuAlign={menuAlign}
                              isPinned={column.getIsPinned()}
                              onPin={(position) => column.pin(position)}
                              pinToStartLabel={list.pinToStart}
                              pinToEndLabel={list.pinToEnd}
                              unpinLabel={list.unpin}
                            />
                          </div>
                        ) : null}
                      </div>
                      {column.getCanResize() ? (
                        <ColumnResizeHandle
                          label={formatTemplate(list.resizeColumn, {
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
            ))}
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
                    {firstErrorStatus === 401 || firstErrorStatus === 403
                      ? dictionary.errors.forbidden
                      : dictionary.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : visibleStock.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <StockRow key={row.id} row={row} table={table} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/**
 * Plain row renderer: the stock projection is read-only — no drag ordering.
 */
function StockRow({
  row,
  table,
}: {
  row: Row<typeof features, InventoryStockRow>;
  table: ReactTable<typeof features, InventoryStockRow>;
}) {
  const isSelected = row.getIsSelected();

  return (
    <TableRow
      className={cn(
        "divide-x bg-background",
        // Overrides the primitive's neutral `data-[state=selected]:bg-muted`
        // with the themed selection tint (same `data-state` variant, so
        // `cn`'s tailwind-merge keeps the later one).
        isSelected && "data-[state=selected]:bg-table-row-selected",
      )}
      data-state={isSelected ? "selected" : undefined}
      aria-selected={isSelected}
      onClick={(event) => row.getToggleSelectedHandler()(event)}
    >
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

export type { StockListProps };
export { StockList };
