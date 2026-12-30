"use client";

import * as React from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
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
  BanIcon,
  EllipsisVerticalIcon,
  EyeIcon,
  HistoryIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  SendIcon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { toast } from "sonner";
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

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useDateFns } from "@/hooks/use-date-fns";
import { cn } from "@/lib/utils";
import { ActivityDialog } from "@/components/activity-dialog";
import { LinearLoading } from "@/components/linear-loading";
import { formatTemplate } from "@/lib/format-template";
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

import type {
  PurchaseOrderStatus,
  PurchaseOrderSummary,
} from "../schemas/inventory-purchase-order-schema";
import {
  INVENTORY_PURCHASE_ORDERS_PATH,
  cancelPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrdersErrorStatus,
  getTransitionPurchaseOrderErrorStatus,
  sendPurchaseOrder,
} from "../services/inventory-purchase-order-service";
import { PurchaseOrderDialog } from "./PurchaseOrderDialog";
import { PurchaseOrderDetailDialog } from "./PurchaseOrderDetailDialog";
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";

type PurchaseOrdersListProps = {
  dictionary: InventoryDictionary["purchaseOrders"];
} & React.ComponentProps<"div">;

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (actions stays). */
const COLUMN_MANAGER_IDS = [
  "supplier",
  "status",
  "expectedAt",
  "reference",
] as const;

/** Fixed width for the column that is not resizable. */
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["actions"]);

/** Badge variant per status — cancelled is the only destructive state. */
const STATUS_BADGE_VARIANTS: Record<
  PurchaseOrderStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "outline",
  sent: "secondary",
  received: "secondary",
  closed: "outline",
  cancelled: "destructive",
};

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type PurchaseOrdersTableMeta = {
  list: InventoryDictionary["purchaseOrders"]["list"];
  canUpdate: boolean;
  canViewActivity: boolean;
  onView: (order: PurchaseOrderSummary) => void;
  onSend: (order: PurchaseOrderSummary) => void;
  onCancel: (order: PurchaseOrderSummary) => void;
  onHistory: (order: PurchaseOrderSummary) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as PurchaseOrdersTableMeta,
});
const helper = createColumnHelper<typeof features, PurchaseOrderSummary>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The actions column keeps a fixed width, is not pinnable, and is always
 * pinned to the end region. Cells resolve per-render state (dictionary,
 * permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "supplier",
    size: 200,
    minSize: 120,
    cell: ({ row }) => <SupplierCell order={row.original} />,
  }),
  helper.display({
    id: "status",
    size: 130,
    minSize: 100,
    cell: ({ row, table }) => (
      <StatusCell order={row.original} list={table.options.meta!.list} />
    ),
  }),
  helper.display({
    id: "expectedAt",
    size: 170,
    minSize: 130,
    cell: ({ row, table }) => (
      <ExpectedAtCell
        order={row.original}
        noValueLabel={table.options.meta!.list.noReference}
      />
    ),
  }),
  helper.display({
    id: "reference",
    size: 170,
    minSize: 120,
    cell: ({ row, table }) => (
      <ReferenceCell
        order={row.original}
        noReferenceLabel={table.options.meta!.list.noReference}
      />
    ),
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
        <PurchaseOrderActionsCell
          order={row.original}
          list={meta.list}
          canUpdate={meta.canUpdate}
          canViewActivity={meta.canViewActivity}
          onView={meta.onView}
          onSend={meta.onSend}
          onCancel={meta.onCancel}
          onHistory={meta.onHistory}
        />
      );
    },
  }),
]);

function SupplierCell({ order }: { order: PurchaseOrderSummary }) {
  return <span className="block truncate font-medium">{order.supplierName}</span>;
}

function StatusCell({
  order,
  list,
}: {
  order: PurchaseOrderSummary;
  list: InventoryDictionary["purchaseOrders"]["list"];
}) {
  return (
    <Badge variant={STATUS_BADGE_VARIANTS[order.status]}>
      {list.status[order.status]}
    </Badge>
  );
}

function ExpectedAtCell({
  order,
  noValueLabel,
}: {
  order: PurchaseOrderSummary;
  noValueLabel: string;
}) {
  const dateFns = useDateFns();

  return (
    <span className="block truncate text-muted-foreground tabular-nums">
      {order.expectedAt
        ? dateFns.format(dateFns.parseISO(order.expectedAt), "d MMMM yyyy", {
            locale: dateFns.locale,
          })
        : noValueLabel}
    </span>
  );
}

function ReferenceCell({
  order,
  noReferenceLabel,
}: {
  order: PurchaseOrderSummary;
  noReferenceLabel: string;
}) {
  return (
    <span className="block truncate text-muted-foreground">
      {order.reference ?? noReferenceLabel}
    </span>
  );
}

function PurchaseOrderActionsCell({
  order,
  list,
  canUpdate,
  canViewActivity,
  onView,
  onSend,
  onCancel,
  onHistory,
}: {
  order: PurchaseOrderSummary;
  list: InventoryDictionary["purchaseOrders"]["list"];
  canUpdate: boolean;
  canViewActivity: boolean;
  onView: (order: PurchaseOrderSummary) => void;
  onSend: (order: PurchaseOrderSummary) => void;
  onCancel: (order: PurchaseOrderSummary) => void;
  onHistory: (order: PurchaseOrderSummary) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  // Transitions are status-legal: cancel only before goods move, send
  // only from a draft.
  const canSend = canUpdate && order.status === "draft";
  const canCancel =
    canUpdate && (order.status === "draft" || order.status === "sent");

  if (!canUpdate && !canViewActivity) return null;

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
      <DropdownMenuContent align={menuAlign} className="w-44">
        <DropdownMenuItem className="min-h-9" onClick={() => onView(order)}>
          <EyeIcon />
          {list.rowMenu.view}
        </DropdownMenuItem>
        {canSend ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onSend(order)}>
            <SendIcon />
            {list.rowMenu.send}
          </DropdownMenuItem>
        ) : null}
        {canCancel ? (
          <DropdownMenuItem
            className="min-h-9"
            variant="destructive"
            onClick={() => onCancel(order)}
          >
            <BanIcon />
            {list.rowMenu.cancel}
          </DropdownMenuItem>
        ) : null}
        {canViewActivity ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onHistory(order)}
          >
            <HistoryIcon />
            {list.rowMenu.history}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The purchase orders list — the engine returns it newest first, so no
 * client ordering. Lines are not on the list: the row opens the detail
 * dialog (the by-id read), and the lifecycle transitions run from the row
 * menu or inside the detail dialog.
 */
function PurchaseOrdersList({
  dictionary,
  className,
  ...props
}: PurchaseOrdersListProps) {
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [detailOrder, setDetailOrder] =
    React.useState<PurchaseOrderSummary | null>(null);
  const [historyTarget, setHistoryTarget] =
    React.useState<PurchaseOrderSummary | null>(null);
  /** A row-menu transition pending its confirm dialog. */
  const [transitionTarget, setTransitionTarget] = React.useState<{
    kind: "send" | "cancel";
    order: PurchaseOrderSummary;
  } | null>(null);
  // TanStack row selection, keyed by the stable row (order) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: [INVENTORY_PURCHASE_ORDERS_PATH],
    queryFn: getPurchaseOrders,
  });

  const orders = data?.purchaseOrders ?? null;

  const canCreate = canWorkspace("inventory:purchase:create");
  const canUpdate = canWorkspace("inventory:purchase:update");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = isError ? getPurchaseOrdersErrorStatus(error) : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = search !== "";

  const visibleOrders = React.useMemo(() => {
    if (orders === null) return [];

    if (!search) return orders;

    return orders.filter(
      (order) =>
        order.supplierName.toLowerCase().includes(search) ||
        (order.reference ?? "").toLowerCase().includes(search)
    );
  }, [orders, search]);

  const transitionMutation = useMutation({
    mutationFn: (target: { kind: "send" | "cancel"; order: PurchaseOrderSummary }) =>
      target.kind === "send"
        ? sendPurchaseOrder(target.order.id)
        : cancelPurchaseOrder(target.order.id),
    onSuccess: (_data, target) => {
      queryClient.invalidateQueries({
        queryKey: [INVENTORY_PURCHASE_ORDERS_PATH],
      });

      toast.success(
        target.kind === "send" ? dictionary.toasts.sent : dictionary.toasts.cancelled
      );
      setTransitionTarget(null);
    },
    onError: (error) => {
      const status = getTransitionPurchaseOrderErrorStatus(error);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.conflict);
      } else if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);
      } else if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);
      } else {
        toast.error(dictionary.toasts.errors.generic);
      }

      setTransitionTarget(null);
    },
  });

  const headerLabels: Record<string, string> = { ...list.columns };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleOrders,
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
      canViewActivity,
      onView: setDetailOrder,
      onSend: (order) => setTransitionTarget({ kind: "send", order }),
      onCancel: (order) => setTransitionTarget({ kind: "cancel", order }),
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
        {orders !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {orders.length}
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
                    onClick={() => refetchOrders()}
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
            ) : visibleOrders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <PurchaseOrderRow key={row.id} row={row} table={table} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <PurchaseOrderDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        dictionary={dictionary}
      />
      {detailOrder ? (
        <PurchaseOrderDetailDialog
          key={detailOrder.id}
          open={detailOrder !== null}
          onOpenChange={(open) => {
            if (!open) setDetailOrder(null);
          }}
          purchaseOrder={detailOrder}
          dictionary={dictionary}
        />
      ) : null}
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="purchase_order"
          entityId={historyTarget.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
      <AlertDialog
        open={transitionTarget !== null}
        onOpenChange={(open) => {
          if (!open) setTransitionTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia>
              {transitionTarget?.kind === "send" ? <SendIcon /> : <BanIcon />}
            </AlertDialogMedia>
            <AlertDialogTitle>
              {transitionTarget
                ? dictionary.confirmDialogs[transitionTarget.kind].title
                : null}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {transitionTarget
                ? dictionary.confirmDialogs[transitionTarget.kind].description
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={transitionMutation.isPending}>
              {transitionTarget
                ? dictionary.confirmDialogs[transitionTarget.kind].cancel
                : null}
            </AlertDialogCancel>
            <AlertDialogAction
              variant={transitionTarget?.kind === "cancel" ? "destructive" : "default"}
              disabled={transitionMutation.isPending}
              onClick={() =>
                transitionTarget && transitionMutation.mutate(transitionTarget)
              }
            >
              {transitionMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : transitionTarget?.kind === "send" ? (
                <SendIcon />
              ) : (
                <BanIcon />
              )}
              {transitionTarget
                ? dictionary.confirmDialogs[transitionTarget.kind].confirm
                : null}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * Plain row renderer: purchase orders arrive newest-first from the engine —
 * no drag ordering.
 */
function PurchaseOrderRow({
  row,
  table,
}: {
  row: Row<typeof features, PurchaseOrderSummary>;
  table: ReactTable<typeof features, PurchaseOrderSummary>;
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

export type { PurchaseOrdersListProps };
export { PurchaseOrdersList };
