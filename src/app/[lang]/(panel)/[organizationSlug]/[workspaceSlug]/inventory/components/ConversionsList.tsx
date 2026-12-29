"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import {
  EllipsisVerticalIcon,
  HistoryIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { cn } from "@/lib/utils";
import { ActivityDialog } from "@/components/activity-dialog";
import { LinearLoading } from "@/components/linear-loading";
import { formatTemplate } from "@/lib/format-template";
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
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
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

import type { InventoryConversion } from "../schemas/inventory-conversion-schema";
import {
  INVENTORY_CONVERSIONS_PATH,
  addSystemUnitConversion,
  deleteConversion,
  getAddSystemUnitConversionErrorStatus,
  getConversions,
  getConversionsErrorStatus,
  getDeleteConversionErrorStatus,
} from "../services/inventory-conversion-service";
import type {
  DeleteConversionErrorStatus,
} from "../services/inventory-conversion-service";
import { ConversionDialog } from "./ConversionDialog";
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";

type ConversionsListProps = {
  dictionary: InventoryDictionary["conversions"];
} & React.ComponentProps<"div">;

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (actions stays). */
const COLUMN_MANAGER_IDS = ["fromUnit", "toUnit", "factor"] as const;

/** Fixed width for the column that is not resizable. */
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["actions"]);

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type ConversionsTableMeta = {
  list: InventoryDictionary["conversions"]["list"];
  canDelete: boolean;
  canViewActivity: boolean;
  onDelete: (conversion: InventoryConversion) => void;
  onHistory: (conversion: InventoryConversion) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as ConversionsTableMeta,
});
const helper = createColumnHelper<typeof features, InventoryConversion>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The actions column keeps a fixed width, is not pinnable, and is always
 * pinned to the end region. Cells resolve per-render state (dictionary,
 * permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "fromUnit",
    size: 180,
    minSize: 120,
    cell: ({ row }) => <ConversionFromUnitCell conversion={row.original} />,
  }),
  helper.display({
    id: "toUnit",
    size: 180,
    minSize: 120,
    cell: ({ row }) => <ConversionToUnitCell conversion={row.original} />,
  }),
  helper.display({
    id: "factor",
    size: 140,
    minSize: 100,
    cell: ({ row }) => <ConversionFactorCell conversion={row.original} />,
  }),
  helper.display({
    id: "actions",
    enableResizing: false,
    // Always pinned to the end region; no pin control is offered.
    enablePinning: false,
    size: ACTIONS_COLUMN_WIDTH,
    cell: ({ row, table }) => {
      const meta = table.options.meta!;

      return (
        <ConversionActionsCell
          conversion={row.original}
          list={meta.list}
          canDelete={meta.canDelete}
          canViewActivity={meta.canViewActivity}
          onDelete={meta.onDelete}
          onHistory={meta.onHistory}
        />
      );
    },
  }),
]);

function ConversionFromUnitCell({
  conversion,
}: {
  conversion: InventoryConversion;
}) {
  return <span className="block truncate font-medium">{conversion.fromUnit}</span>;
}

function ConversionToUnitCell({
  conversion,
}: {
  conversion: InventoryConversion;
}) {
  return (
    <span className="block truncate text-muted-foreground">
      {conversion.toUnit}
    </span>
  );
}

function ConversionFactorCell({
  conversion,
}: {
  conversion: InventoryConversion;
}) {
  return (
    <span className="block truncate text-muted-foreground tabular-nums">
      {conversion.factor}
    </span>
  );
}

function ConversionActionsCell({
  conversion,
  list,
  canDelete,
  canViewActivity,
  onDelete,
  onHistory,
}: {
  conversion: InventoryConversion;
  list: InventoryDictionary["conversions"]["list"];
  canDelete: boolean;
  canViewActivity: boolean;
  onDelete: (conversion: InventoryConversion) => void;
  onHistory: (conversion: InventoryConversion) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  if (!canDelete && !canViewActivity) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={list.rowMenu.label}
          />
        }
      >
        <EllipsisVerticalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={menuAlign} className="w-40">
        {canDelete ? (
          <DropdownMenuItem
            className="min-h-9"
            variant="destructive"
            onClick={() => onDelete(conversion)}
          >
            <Trash2Icon />
            {list.rowMenu.delete}
          </DropdownMenuItem>
        ) : null}
        {canViewActivity ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onHistory(conversion)}
          >
            <HistoryIcon />
            {list.rowMenu.history}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ConversionsList({
  dictionary,
  className,
  ...props
}: ConversionsListProps) {
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] =
    React.useState<InventoryConversion | null>(null);
  const [historyTarget, setHistoryTarget] =
    React.useState<InventoryConversion | null>(null);
  // TanStack row selection, keyed by the stable row (conversion) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchConversions,
  } = useQuery({
    queryKey: [INVENTORY_CONVERSIONS_PATH],
    queryFn: getConversions,
  });

  const conversions = data?.conversions ?? null;

  // Conversions are ingredient-domain config: create, delete and the system
  // seed all ride `inventory:ingredient:update`.
  const canManage = canWorkspace("inventory:ingredient:update");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = isError ? getConversionsErrorStatus(error) : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = search !== "";

  const visibleConversions = React.useMemo(() => {
    if (conversions === null) return [];

    if (!search) return conversions;

    return conversions.filter(
      (conversion) =>
        conversion.fromUnit.toLowerCase().includes(search) ||
        conversion.toUnit.toLowerCase().includes(search)
    );
  }, [conversions, search]);

  const deleteMutation = useMutation({
    mutationFn: (conversionId: string) => deleteConversion(conversionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [INVENTORY_CONVERSIONS_PATH] });
      toast.success(dictionary.toasts.deleted);
      setDeleteTarget(null);
    },
    onError: (deleteError) => {
      const status: DeleteConversionErrorStatus | null =
        getDeleteConversionErrorStatus(deleteError);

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

  const seedMutation = useMutation({
    mutationFn: () => addSystemUnitConversion(),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [INVENTORY_CONVERSIONS_PATH] });

      if (!data.system) {
        toast.error(dictionary.toasts.errors.generic);

        return;
      }

      toast.success(
        formatTemplate(dictionary.seedSystem.seeded, {
          added: String(data.system.added),
          skipped: String(data.system.skipped),
        })
      );
    },
    onError: (seedError) => {
      const status = getAddSystemUnitConversionErrorStatus(seedError);

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const headerLabels: Record<string, string> = { ...list.columns };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleConversions,
    getRowId: (row) => row.id,
    // Click-to-select rows, owned as controlled state so selections survive
    // refetches (rows keyed by the stable `getRowId`).
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    // `onChange` commits widths while dragging for a live preview; the
    // direction inverts the drag delta at the source for RTL layouts.
    columnResizeMode: "onChange",
    columnResizeDirection: direction,
    // The actions column is always pinned to the end region.
    initialState: {
      columnPinning: { start: [], end: ["actions"] },
    },
    meta: {
      list,
      canDelete: canManage,
      canViewActivity,
      onDelete: setDeleteTarget,
      onHistory: setHistoryTarget,
    },
  });

  const columnCount = table.getVisibleLeafColumns().length;
  const isSeedPending = seedMutation.isPending;

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}
      {...props}
    >
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
        {conversions !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {conversions.length}
          </Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canManage ? (
          <>
            <Button
              size="sm"
              variant="outline"
              className="w-full lg:ms-auto lg:w-auto"
              disabled={isSeedPending}
              onClick={() => seedMutation.mutate()}
            >
              {isSeedPending ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
              {dictionary.seedSystem.label}
            </Button>
            <Button
              size="sm"
              className="w-full lg:w-auto"
              onClick={() => setIsCreateOpen(true)}
            >
              <PlusIcon />
              {dictionary.create}
            </Button>
          </>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <div className="me-auto flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={list.reload}
                    disabled={isFetching}
                    onClick={() => refetchConversions()}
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
        {/* Also shown for background refetches (reload button, invalidations),
            where `isLoading` alone stays false once data is cached. */}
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
                      ? dictionary.toasts.errors.forbidden
                      : dictionary.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : visibleConversions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <ConversionRow key={row.id} row={row} table={table} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <ConversionDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        dictionary={dictionary}
      />
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="unit_conversion"
          entityId={historyTarget.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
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
            <AlertDialogTitle>{dictionary.deleteDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {dictionary.deleteDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              {dictionary.deleteDialog.cancel}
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
              {dictionary.deleteDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * Plain row renderer: conversions are workspace config — no drag ordering.
 */
function ConversionRow({
  row,
  table,
}: {
  row: Row<typeof features, InventoryConversion>;
  table: ReactTable<typeof features, InventoryConversion>;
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
              // The actions button fills the cell height; no cell padding.
              cell.column.id === "actions" && "p-0",
              pinned && "sticky",
            )}
            onClick={
              cell.column.id === "actions"
                ? (event) => event.stopPropagation()
                : undefined
            }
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

export type { ConversionsListProps };
export { ConversionsList };
