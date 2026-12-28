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
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import type { DragEndEvent } from "@dnd-kit/react";
import type {
  ReactTable,
  Row,
  RowSelectionState,
} from "@tanstack/react-table";
import {
  EllipsisVerticalIcon,
  GripVerticalIcon,
  HistoryIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useDateFns } from "@/hooks/use-date-fns";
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

import type { CatalogStation } from "../schemas/catalog-station-schema";
import {
  CATALOG_STATIONS_PATH,
  deleteStation,
  getDeleteStationErrorStatus,
  getReorderStationsErrorStatus,
  getStations,
  getStationsErrorStatus,
  reorderStations,
} from "../services/catalog-station-service";
import type {
  DeleteStationErrorStatus,
  GetStationsResponse,
  ReorderStationsBody,
} from "../services/catalog-station-service";
import { StationDialog } from "./StationDialog";
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";

type StationsListProps = {
  dictionary: MenuDictionary["stations"];
} & React.ComponentProps<"div">;

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (drag handle and actions stay). */
const COLUMN_MANAGER_IDS = ["name", "createdAt"] as const;

/** Fixed widths for the two columns that are not resizable. */
const DRAG_HANDLE_COLUMN_WIDTH = 48;
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["handle", "actions"]);

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type StationsTableMeta = {
  list: MenuDictionary["stations"]["list"];
  canUpdate: boolean;
  canDelete: boolean;
  canViewActivity: boolean;
  isDragEnabled: boolean;
  onEdit: (station: CatalogStation) => void;
  onDelete: (station: CatalogStation) => void;
  onHistory: (station: CatalogStation) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as StationsTableMeta,
});
const helper = createColumnHelper<typeof features, CatalogStation>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The drag handle and actions keep fixed widths; neither is pinnable, and
 * actions is always pinned to the end region. Cells resolve per-render
 * state (dictionary, permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "handle",
    enableResizing: false,
    enablePinning: false,
    size: DRAG_HANDLE_COLUMN_WIDTH,
    // Rendered manually inside SortableStationRow: the drag handle ref
    // comes from the row-level `useSortable` call.
    cell: () => null,
  }),
  helper.display({
    id: "name",
    size: 220,
    minSize: 120,
    cell: ({ row }) => <StationNameCell station={row.original} />,
  }),
  helper.display({
    id: "createdAt",
    size: 160,
    minSize: 120,
    cell: ({ row }) => <StationCreatedAtCell station={row.original} />,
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
        <StationActionsCell
          station={row.original}
          list={meta.list}
          canUpdate={meta.canUpdate}
          canDelete={meta.canDelete}
          canViewActivity={meta.canViewActivity}
          onEdit={meta.onEdit}
          onDelete={meta.onDelete}
          onHistory={meta.onHistory}
        />
      );
    },
  }),
]);

function StationNameCell({ station }: { station: CatalogStation }) {
  return (
    <span className="truncate font-medium">{station.name}</span>
  );
}

function StationCreatedAtCell({ station }: { station: CatalogStation }) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(station.createdAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function StationActionsCell({
  station,
  list,
  canUpdate,
  canDelete,
  canViewActivity,
  onEdit,
  onDelete,
  onHistory,
}: {
  station: CatalogStation;
  list: MenuDictionary["stations"]["list"];
  canUpdate: boolean;
  canDelete: boolean;
  canViewActivity: boolean;
  onEdit: (station: CatalogStation) => void;
  onDelete: (station: CatalogStation) => void;
  onHistory: (station: CatalogStation) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  if (!canUpdate && !canDelete && !canViewActivity) return null;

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
        {canViewActivity ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onHistory(station)}>
            <HistoryIcon />
            {list.rowMenu.history}
          </DropdownMenuItem>
        ) : null}
        {canUpdate ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onEdit(station)}>
            <PencilIcon />
            {list.rowMenu.edit}
          </DropdownMenuItem>
        ) : null}
        {canDelete ? (
          <DropdownMenuItem
            className="min-h-9"
            variant="destructive"
            onClick={() => onDelete(station)}
          >
            <Trash2Icon />
            {list.rowMenu.delete}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Row renderer with the sortable wiring at the row level: the drag-handle
 * column is rendered manually (its ref comes from `useSortable`), every
 * other cell goes through the TanStack cell model with sticky pinned cells.
 */
function SortableStationRow({
  row,
  table,
}: {
  row: Row<typeof features, CatalogStation>;
  table: ReactTable<typeof features, CatalogStation>;
}) {
  const meta = row.table.options.meta as StationsTableMeta;
  const list = meta.list;
  const isSelected = row.getIsSelected();
  const { ref, handleRef, isDragging } = useSortable({
    id: row.original.id,
    index: row.index,
    type: "station",
    disabled: !meta.isDragEnabled,
  });

  return (
    <TableRow
      ref={ref}
      className={cn(
        "divide-x bg-background",
        // Overrides the primitive's neutral `data-[state=selected]:bg-muted`
        // with the themed selection tint (same `data-state` variant, so
        // `cn`'s tailwind-merge keeps the later one).
        isSelected && "data-[state=selected]:bg-table-row-selected",
      )}
      style={{ opacity: isDragging ? 0.5 : undefined }}
      data-state={isSelected ? "selected" : undefined}
      aria-selected={isSelected}
      onClick={(event) => row.getToggleSelectedHandler()(event)}
    >
      {row.getVisibleCells().map((cell) => {
        const pinned = cell.column.getIsPinned();

        // The drag handle cell is wired to the row-level sortable handle.
        if (cell.column.id === "handle") {
          return (
            <TableCell
              key={cell.id}
              className="text-center bg-inherit"
              // Dragging from the handle is not a row click: opening it
              // never (de)selects the row.
              onClick={(event) => event.stopPropagation()}
            >
              {meta.isDragEnabled ? (
                <button
                  type="button"
                  ref={handleRef}
                  className="inline-flex cursor-grab text-muted-foreground active:cursor-grabbing"
                  aria-label={list.dragHandle}
                >
                  <GripVerticalIcon className="size-4" />
                </button>
              ) : null}
            </TableCell>
          );
        }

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
            // Opening the actions menu is not a row click: it never
            // (de)selects the row.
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

/**
 * Moves one id between two indexes of the full id list — the drag order the
 * position updates are derived from.
 */
function moveIds(ids: string[], fromIndex: number, toIndex: number): string[] {
  const next = [...ids];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);

  return next;
}

function StationsList({ dictionary, className, ...props }: StationsListProps) {
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editStation, setEditStation] = React.useState<CatalogStation | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<CatalogStation | null>(null);
  const [historyTarget, setHistoryTarget] = React.useState<CatalogStation | null>(null);
  // TanStack row selection, keyed by the stable row (station) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchStations,
  } = useQuery({
    queryKey: [CATALOG_STATIONS_PATH],
    queryFn: getStations,
  });

  const stations = data?.stations ?? null;

  const canCreate = canWorkspace("catalog:station:create");
  const canUpdate = canWorkspace("catalog:station:update");
  const canDelete = canWorkspace("catalog:station:delete");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = isError ? getStationsErrorStatus(error) : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = search !== "";
  const isDragEnabled = canUpdate && !isFilterActive && !isLoading && !isError;

  const visibleStations = React.useMemo(() => {
    if (stations === null) return [];

    if (!search) return stations;

    return stations.filter((station) =>
      station.name.toLowerCase().includes(search)
    );
  }, [stations, search]);

  const deleteMutation = useMutation({
    mutationFn: (stationId: string) => deleteStation(stationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CATALOG_STATIONS_PATH] });
      toast.success(dictionary.toasts.deleted);
      setDeleteTarget(null);
    },
    onError: (deleteError) => {
      const status: DeleteStationErrorStatus | null =
        getDeleteStationErrorStatus(deleteError);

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

  const reorderMutation = useMutation({
    mutationFn: (input: ReorderStationsBody) => reorderStations(input),
    onSuccess: (data) => {
      // The engine answers with the reordered rows; write them through so a
      // following drag and any position read stay authoritative even before
      // the invalidation settles.
      queryClient.setQueryData<GetStationsResponse>(
        [CATALOG_STATIONS_PATH],
        data,
      );
      toast.success(dictionary.toasts.reordered);
    },
    onError: (reorderError) => {
      const status = getReorderStationsErrorStatus(reorderError);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.staleOrder);
      } else if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);
      } else {
        toast.error(dictionary.toasts.errors.generic);
      }

      // A rejected reorder never silently keeps the optimistic order.
      queryClient.invalidateQueries({ queryKey: [CATALOG_STATIONS_PATH] });
    },
  });

  function handleDragEnd(event: DragEndEvent) {
    if (event.canceled || stations === null) return;

    // With optimistic sorting (on by default) source and target refer to the
    // same element during a drag — the move is read from the source's
    // initialIndex → index delta instead of comparing ids.
    const { source } = event.operation;

    if (!isSortable(source)) return;

    const { initialIndex, index } = source;

    if (initialIndex === index) return;

    const nextIds = moveIds(
      stations.map((station) => station.id),
      initialIndex,
      index,
    );

    // Optimistic: commit the new order to the cache, then let the engine
    // confirm; a failed update restores the server order by invalidation.
    queryClient.setQueryData<GetStationsResponse>(
      [CATALOG_STATIONS_PATH],
      (previous) =>
        previous
          ? {
              stations: nextIds.flatMap((id) => {
                const station = previous.stations.find(
                  (candidate) => candidate.id === id,
                );

                return station ? [station] : [];
              }),
            }
          : previous,
    );

    // The engine rewrites positions 0..n-1 from the full ordered id list
    // (dragging is disabled while filters are active, so the visible rows
    // are the whole workspace list).
    reorderMutation.mutate({ stationIds: nextIds });
  }

  const headerLabels: Record<string, string> = {
    handle: list.dragHandle,
    ...list.columns,
  };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleStations,
    // Stable identity, not the default index: dnd-kit's optimistic sorting
    // physically moves the row DOM nodes during drag, so React must key rows
    // by the station id to re-map fibers onto the moved nodes. Index keys
    // make React patch content in place and the grid desyncs from the data.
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
      canUpdate,
      canDelete,
      canViewActivity,
      isDragEnabled,
      onEdit: setEditStation,
      onDelete: setDeleteTarget,
      onHistory: setHistoryTarget,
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
        {stations !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {stations.length}
          </Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canCreate ? (
          <Button
            size="sm"
            className="w-full lg:ms-auto lg:w-auto"
            onClick={() => setIsCreateOpen(true)}
          >
            <PlusIcon />
            {dictionary.create}
          </Button>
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
                    onClick={() => refetchStations()}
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
                        <span
                          className={
                            column.id === "handle" ? "sr-only" : undefined
                          }
                        >
                          {headerLabels[column.id]}
                        </span>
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
            ) : visibleStations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              <DragDropProvider onDragEnd={handleDragEnd}>
                {table.getRowModel().rows.map((row) => (
                  <SortableStationRow key={row.id} row={row} table={table} />
                ))}
              </DragDropProvider>
            )}
          </TableBody>
        </Table>
      </div>
      <StationDialog
        open={isCreateOpen || editStation !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditStation(null);
          }
        }}
        station={editStation}
        dictionary={dictionary}
      />
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="kitchen_station"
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

export type { StationsListProps };
export { StationsList };
