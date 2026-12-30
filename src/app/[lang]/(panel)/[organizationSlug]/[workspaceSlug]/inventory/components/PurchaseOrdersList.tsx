"use client";

import * as React from "react";
import {
  keepPreviousData,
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
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  EllipsisVerticalIcon,
  EyeIcon,
  HistoryIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  SendIcon,
  XIcon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { format } from "date-fns";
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
import { useCalendarProps } from "@/hooks/use-calendar-props";
import { cn } from "@/lib/utils";
import { ActivityDialog } from "@/components/activity-dialog";
import { LinearLoading } from "@/components/linear-loading";
import { formatTemplate } from "@/lib/format-template";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
import type { GetPurchaseOrdersQuery } from "../services/inventory-purchase-order-service";
import {
  INVENTORY_PURCHASE_ORDERS_PATH,
  cancelPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrdersErrorStatus,
  getTransitionPurchaseOrderErrorStatus,
  sendPurchaseOrder,
} from "../services/inventory-purchase-order-service";
import {
  INVENTORY_SUPPLIERS_PATH,
  getSuppliers,
} from "../services/inventory-supplier-service";
import { PurchaseOrderDialog } from "./PurchaseOrderDialog";
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";

type PurchaseOrdersListProps = {
  dictionary: InventoryDictionary["purchaseOrders"];
  /** The workspace's base-unit display names, for the quantity hint. */
  baseUnitLabels: InventoryDictionary["stock"]["units"];
  /**
   * Debounce applied to the server-side supplier-name search. Defaults to
   * `SEARCH_DEBOUNCE_MS`; tests pass `0` to flush on the next tick.
   */
  searchDebounceMs?: number;
} & React.ComponentProps<"div">;

type StatusFilterValue = "all" | PurchaseOrderStatus;
type SupplierFilterValue = "all" | string;

const STATUS_FILTER_VALUES: StatusFilterValue[] = [
  "all",
  "draft",
  "sent",
  "received",
  "closed",
  "cancelled",
];

const PAGE_SIZE = 50;

const SEARCH_DEBOUNCE_MS = 300;

const LOADING_ROW_COUNT = 5;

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
  onEdit: (order: PurchaseOrderSummary) => void;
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

const EMPTY_ORDERS: PurchaseOrderSummary[] = [];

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
          onEdit={meta.onEdit}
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
  onEdit,
  onSend,
  onCancel,
  onHistory,
}: {
  order: PurchaseOrderSummary;
  list: InventoryDictionary["purchaseOrders"]["list"];
  canUpdate: boolean;
  canViewActivity: boolean;
  onView: (order: PurchaseOrderSummary) => void;
  onEdit: (order: PurchaseOrderSummary) => void;
  onSend: (order: PurchaseOrderSummary) => void;
  onCancel: (order: PurchaseOrderSummary) => void;
  onHistory: (order: PurchaseOrderSummary) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  // Status-legal entries: only drafts can be edited, cancel only before
  // goods move, send only from a draft.
  const canEdit = canUpdate && order.status === "draft";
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
        {canEdit ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onEdit(order)}>
            <PencilIcon />
            {list.rowMenu.edit}
          </DropdownMenuItem>
        ) : null}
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
 * One bound of the expected-delivery window filter: a Jalali popover
 * calendar writing a plain `yyyy-MM-dd` date. The value is serialized to an
 * ISO instant at query time — plain date-fns for the wire value (jalali
 * formatters would emit jalali years into engine-bound values).
 */
function DateFilterField({
  label,
  clearLabel,
  value,
  onChange,
  disabled,
}: {
  label: string;
  clearLabel: string;
  /** `""` when unset, otherwise a plain `yyyy-MM-dd` date. */
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const calendarProps = useCalendarProps();
  const dateFns = useDateFns();
  const selected = value ? new Date(`${value}T00:00:00`) : undefined;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            aria-label={label}
            disabled={disabled}
            className={cn(
              "w-full justify-start font-normal lg:w-40 lg:flex-none",
              !value && "text-muted-foreground",
            )}
          />
        }
      >
        <CalendarIcon />
        {value
          ? dateFns.format(dateFns.parseISO(`${value}T00:00:00`), "d MMMM yyyy", {
              locale: dateFns.locale,
            })
          : label}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          {...calendarProps}
          captionLayout="dropdown"
          selected={selected}
          onSelect={(date) => {
            if (date) {
              onChange(format(date, "yyyy-MM-dd"));
            }
          }}
        />
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full"
            disabled={disabled}
            onClick={() => onChange("")}
          >
            <XIcon />
            {clearLabel}
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

/**
 * The purchase orders list — the engine returns a paginated page, newest
 * first, so no client ordering. Every filter is server-side (`status`,
 * `supplierId`, the debounced supplier-name search and the expectedFrom /
 * expectedTo delivery window), and applying any of them restarts
 * pagination. Lines are not on the list: the row opens the shared dialog
 * (view locks the inputs, edit patches a draft), and the lifecycle
 * transitions run from the row menu or inside the view dialog.
 */
function PurchaseOrdersList({
  dictionary,
  baseUnitLabels,
  searchDebounceMs,
  className,
  ...props
}: PurchaseOrdersListProps) {
  const list = dictionary.list;
  const searchDebounce = searchDebounceMs ?? SEARCH_DEBOUNCE_MS;
  const direction = useDirection();
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const menuAlign = direction === "rtl" ? "start" : "end";

  const [searchInput, setSearchInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [supplierFilter, setSupplierFilter] =
    React.useState<SupplierFilterValue>("all");
  const [statusFilter, setStatusFilter] =
    React.useState<StatusFilterValue>("all");
  const [expectedFrom, setExpectedFrom] = React.useState("");
  const [expectedTo, setExpectedTo] = React.useState("");
  const [offset, setOffset] = React.useState(0);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  /** The row-menu targets; the dialog fetches the lines by id. */
  const [viewTarget, setViewTarget] = React.useState<PurchaseOrderSummary | null>(
    null
  );
  const [editTarget, setEditTarget] = React.useState<PurchaseOrderSummary | null>(
    null
  );
  const [historyTarget, setHistoryTarget] =
    React.useState<PurchaseOrderSummary | null>(null);
  /** A row-menu transition pending its confirm dialog. */
  const [transitionTarget, setTransitionTarget] = React.useState<{
    kind: "send" | "cancel";
    order: PurchaseOrderSummary;
  } | null>(null);
  // TanStack row selection, keyed by the stable row (order) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  // The search is a server filter (`supplierName`), so the typed value is
  // debounced into the applied query — every keystroke must not become a
  // request. Applying a value (and every filter change below) restarts
  // pagination.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setOffset(0);
    }, searchDebounce);

    return () => window.clearTimeout(timer);
  }, [searchInput, searchDebounce]);

  const ordersQuery = React.useMemo<GetPurchaseOrdersQuery>(() => {
    return {
      supplierName: searchQuery || undefined,
      status: statusFilter === "all" ? undefined : statusFilter,
      supplierId: supplierFilter === "all" ? undefined : supplierFilter,
      // The picked date travels as the local calendar day; orders are
      // stored at a local midnight, so both bounds are inclusive.
      expectedFrom: expectedFrom
        ? new Date(`${expectedFrom}T00:00:00`).toISOString()
        : undefined,
      expectedTo: expectedTo
        ? new Date(`${expectedTo}T23:59:59.999`).toISOString()
        : undefined,
      limit: PAGE_SIZE,
      offset,
    };
  }, [searchQuery, statusFilter, supplierFilter, expectedFrom, expectedTo, offset]);

  const {
    data,
    isPending,
    isError,
    error,
    isFetching,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: [INVENTORY_PURCHASE_ORDERS_PATH, ordersQuery],
    queryFn: () => getPurchaseOrders(ordersQuery),
    placeholderData: keepPreviousData,
  });

  // The supplier filter shares the suppliers cache with the order form.
  const suppliersQuery = useQuery({
    queryKey: [INVENTORY_SUPPLIERS_PATH],
    queryFn: getSuppliers,
  });

  const suppliers = suppliersQuery.data?.suppliers ?? null;
  const orders = data?.purchaseOrders ?? null;
  const total = data?.total ?? 0;

  const canCreate = canWorkspace("inventory:purchase:create");
  const canUpdate = canWorkspace("inventory:purchase:update");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = isError ? getPurchaseOrdersErrorStatus(error) : null;

  const isFilterActive =
    searchQuery !== "" ||
    supplierFilter !== "all" ||
    statusFilter !== "all" ||
    expectedFrom !== "" ||
    expectedTo !== "";

  const transitionMutation = useMutation({
    mutationFn: (target: { kind: "send" | "cancel"; order: PurchaseOrderSummary }) =>
      target.kind === "send"
        ? sendPurchaseOrder(target.order.id)
        : cancelPurchaseOrder(target.order.id),
    onSuccess: (_data, target) => {
      queryClient.invalidateQueries({
        queryKey: [INVENTORY_PURCHASE_ORDERS_PATH],
      });
      queryClient.invalidateQueries({
        queryKey: [
          `${INVENTORY_PURCHASE_ORDERS_PATH}/${target.order.id}`,
        ],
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
    data: orders ?? EMPTY_ORDERS,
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
      onView: setViewTarget,
      onEdit: setEditTarget,
      onSend: (order) => setTransitionTarget({ kind: "send", order }),
      onCancel: (order) => setTransitionTarget({ kind: "cancel", order }),
      onHistory: setHistoryTarget,
    },
  });

  const columnCount = table.getVisibleLeafColumns().length;

  const supplierFilterOptions = React.useMemo(
    () => [
      { value: "all", label: list.supplierFilter.all },
      ...(suppliers ?? []).map((supplier) => ({
        value: supplier.id,
        label: supplier.isActive
          ? supplier.name
          : `${supplier.name} (${dictionary.archivedLabel})`,
      })),
    ],
    [suppliers, list, dictionary.archivedLabel],
  );

  const statusFilterOptions = React.useMemo(
    () =>
      STATUS_FILTER_VALUES.map((value) => ({
        value,
        label:
          value === "all" ? list.statusFilter.all : list.status[value],
      })),
    [list],
  );

  const supplierFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(supplierFilterOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [supplierFilterOptions],
  );

  const statusFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(statusFilterOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [statusFilterOptions],
  );

  const currentPage = Math.floor(offset / PAGE_SIZE);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const isPreviousDisabled = currentPage === 0;
  const isNextDisabled = offset + (orders?.length ?? 0) >= total;
  const showingText =
    orders && orders.length > 0
      ? formatTemplate(list.pagination.showing, {
          from: String(offset + 1),
          to: String(offset + orders.length),
          total: String(total),
        })
      : "";

  function goToPreviousPage() {
    setOffset(Math.max(0, offset - PAGE_SIZE));
  }

  function goToNextPage() {
    setOffset(Math.min((pageCount - 1) * PAGE_SIZE, offset + PAGE_SIZE));
  }

  function goToFirstPage() {
    setOffset(0);
  }

  function goToLastPage() {
    setOffset((pageCount - 1) * PAGE_SIZE);
  }

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}
      {...props}
    >
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
        {data ? (
          <Badge variant="secondary" className="tabular-nums">
            {total}
          </Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full flex-wrap gap-2 lg:w-auto">
          <Combobox
            items={supplierFilterItems}
            value={supplierFilter}
            onValueChange={(value) => {
              setSupplierFilter((value ?? "all") as SupplierFilterValue);
              setOffset(0);
            }}
          >
            <ComboboxInput
              className="min-w-0 flex-1 lg:w-44 lg:flex-none"
              disabled={isPending}
              placeholder={list.supplierFilter.label}
              aria-label={list.supplierFilter.label}
              showClear
            />
            <ComboboxContent>
              <ComboboxList>
                {supplierFilterOptions.map((option) => (
                  <ComboboxItem key={option.value} value={option.value}>
                    {option.label}
                  </ComboboxItem>
                ))}
              </ComboboxList>
              <ComboboxEmpty>{list.search.notFound}</ComboboxEmpty>
            </ComboboxContent>
          </Combobox>
          <Combobox
            items={statusFilterItems}
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter((value ?? "all") as StatusFilterValue);
              setOffset(0);
            }}
          >
            <ComboboxInput
              className="min-w-0 flex-1 lg:w-40 lg:flex-none"
              disabled={isPending}
              placeholder={list.statusFilter.label}
              aria-label={list.statusFilter.label}
              showClear
            />
            <ComboboxContent>
              <ComboboxList>
                {statusFilterOptions.map((option) => (
                  <ComboboxItem key={option.value} value={option.value}>
                    {option.label}
                  </ComboboxItem>
                ))}
              </ComboboxList>
              <ComboboxEmpty>{list.search.notFound}</ComboboxEmpty>
            </ComboboxContent>
          </Combobox>
          <DateFilterField
            label={list.expectedFrom.label}
            clearLabel={dictionary.form.expectedAt.clear}
            value={expectedFrom}
            onChange={(value) => {
              setExpectedFrom(value);
              setOffset(0);
            }}
            disabled={isPending}
          />
          <DateFilterField
            label={list.expectedTo.label}
            clearLabel={dictionary.form.expectedAt.clear}
            value={expectedTo}
            onChange={(value) => {
              setExpectedTo(value);
              setOffset(0);
            }}
            disabled={isPending}
          />
        </div>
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
              columns={["supplier", "status", "expectedAt", "reference"].map(
                (id) => ({
                  id,
                  label: headerLabels[id],
                  isVisible: table.getColumn(id)?.getIsVisible() ?? false,
                  onToggle: (visible) =>
                    table.getColumn(id)?.toggleVisibility(visible),
                })
              )}
            />
          </div>
          <InputGroup className="w-full sm:w-64">
            <InputGroupInput
              type="search"
              disabled={isPending}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={list.search.label}
              aria-label={list.search.label}
            />
            <InputGroupAddon align="inline-start">
              <IoIosSearch className="size-5" />
            </InputGroupAddon>
          </InputGroup>
        </div>
        {/* Also shown for background refetches (reload button, invalidations,
            page changes), where `isPending` alone stays false once data is
            cached. */}
        {isPending || isFetching ? (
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
            {isPending ? (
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
            ) : orders !== null && orders.length === 0 ? (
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
        {orders !== null && orders.length > 0 ? (
          <div className="flex items-center justify-between border-t px-3 py-2">
            <span className="text-sm text-muted-foreground tabular-nums">
              {showingText}
            </span>
            <div className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label={list.pagination.first}
                      disabled={isPreviousDisabled || isPending}
                      onClick={goToFirstPage}
                    />
                  }
                >
                  {direction === "rtl" ? (
                    <ChevronsRightIcon />
                  ) : (
                    <ChevronsLeftIcon />
                  )}
                </TooltipTrigger>
                <TooltipContent>{list.pagination.first}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label={list.pagination.previous}
                      disabled={isPreviousDisabled || isPending}
                      onClick={goToPreviousPage}
                    />
                  }
                >
                  {direction === "rtl" ? (
                    <ChevronRightIcon />
                  ) : (
                    <ChevronLeftIcon />
                  )}
                </TooltipTrigger>
                <TooltipContent>{list.pagination.previous}</TooltipContent>
              </Tooltip>
              <span className="text-sm text-muted-foreground tabular-nums">
                {currentPage + 1} / {pageCount}
              </span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label={list.pagination.next}
                      disabled={isNextDisabled || isPending}
                      onClick={goToNextPage}
                    />
                  }
                >
                  {direction === "rtl" ? (
                    <ChevronLeftIcon />
                  ) : (
                    <ChevronRightIcon />
                  )}
                </TooltipTrigger>
                <TooltipContent>{list.pagination.next}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label={list.pagination.last}
                      disabled={isNextDisabled || isPending}
                      onClick={goToLastPage}
                    />
                  }
                >
                  {direction === "rtl" ? (
                    <ChevronsLeftIcon />
                  ) : (
                    <ChevronsRightIcon />
                  )}
                </TooltipTrigger>
                <TooltipContent>{list.pagination.last}</TooltipContent>
              </Tooltip>
            </div>
          </div>
        ) : null}
      </div>
      <PurchaseOrderDialog
        open={isCreateOpen || viewTarget !== null || editTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setViewTarget(null);
            setEditTarget(null);
          }
        }}
        mode={
          editTarget !== null ? "edit" : viewTarget !== null ? "view" : "create"
        }
        purchaseOrder={editTarget ?? viewTarget}
        dictionary={dictionary}
        baseUnitLabels={baseUnitLabels}
      />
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
