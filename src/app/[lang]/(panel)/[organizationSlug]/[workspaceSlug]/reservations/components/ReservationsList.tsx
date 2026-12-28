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
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import {
  ArmchairIcon,
  CheckIcon,
  EllipsisVerticalIcon,
  HistoryIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  UserXIcon,
  XIcon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { toast } from "sonner";

import type { Dictionary as ReservationsDictionary } from "@/internalization/dictionaries/reservations/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import {
  FLOOR_TABLES_PATH,
  getTables,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/services/floor-service";
import { useDateFns } from "@/hooks/use-date-fns";
import { cn } from "@/lib/utils";
import { ActivityDialog } from "@/components/activity-dialog";
import { LinearLoading } from "@/components/linear-loading";
import { formatTemplate } from "@/lib/format-template";
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";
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

import type { Reservation } from "../schemas/reservation-schema";
import {
  RESERVATIONS_PATH,
  deleteReservation,
  getDeleteReservationErrorStatus,
  getReservations,
  getReservationsErrorStatus,
  getSeatReservationErrorStatus,
  getUpdateReservationErrorStatus,
  seatReservation,
  updateReservation,
} from "../services/reservation-service";
import type { SeatReservationBody } from "../schemas/reservation-schema";
import { ReservationDialog } from "./ReservationDialog";
import { SeatReservationDialog } from "./SeatReservationDialog";

type ReservationsListProps = {
  dictionary: ReservationsDictionary;
} & React.ComponentProps<"div">;

type StatusFilterValue =
  | "all"
  | "pending"
  | "confirmed"
  | "seated"
  | "cancelled"
  | "no_show";

const STATUS_FILTER_VALUES: StatusFilterValue[] = [
  "all",
  "pending",
  "confirmed",
  "seated",
  "cancelled",
  "no_show",
];

/** Lifecycle transitions sent through `updateReservation`. */
type TransitionStatus = "confirmed" | "cancelled" | "no_show";

/** Seated/cancelled/no_show are terminal: frozen for edits and transitions. */
const TERMINAL_STATUSES: ReadonlySet<Reservation["status"]> = new Set([
  "seated",
  "cancelled",
  "no_show",
]);

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (actions stay). */
const COLUMN_MANAGER_IDS = [
  "guestName",
  "guestPhone",
  "partySize",
  "scheduledFor",
  "table",
  "status",
  "createdAt",
] as const;

/** Fixed width for the actions column, which is not resizable. */
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["actions", "partySize", "status"]);

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type ReservationsTableMeta = {
  list: ReservationsDictionary["list"];
  tablesById: Map<string, FloorTable>;
  canUpdate: boolean;
  canDelete: boolean;
  canViewActivity: boolean;
  onEdit: (reservation: Reservation) => void;
  onSeat: (reservation: Reservation) => void;
  onTransition: (reservation: Reservation, status: TransitionStatus) => void;
  onDelete: (reservation: Reservation) => void;
  onHistory: (reservation: Reservation) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  tableMeta: {} as ReservationsTableMeta,
});
const helper = createColumnHelper<typeof features, Reservation>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The actions column keeps a fixed width, is not pinnable and is always
 * pinned to the end region. Cells resolve per-render state (dictionary,
 * tables, permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "guestName",
    size: 200,
    minSize: 120,
    cell: ({ row }) => <ReservationGuestNameCell reservation={row.original} />,
  }),
  helper.display({
    id: "guestPhone",
    size: 140,
    minSize: 100,
    cell: ({ row }) => <ReservationGuestPhoneCell reservation={row.original} />,
  }),
  helper.display({
    id: "partySize",
    size: 88,
    minSize: 64,
    cell: ({ row }) => <ReservationPartySizeCell reservation={row.original} />,
  }),
  helper.display({
    id: "scheduledFor",
    size: 200,
    minSize: 150,
    cell: ({ row }) => (
      <ReservationScheduledForCell reservation={row.original} />
    ),
  }),
  helper.display({
    id: "table",
    size: 140,
    minSize: 100,
    cell: ({ row, table }) => (
      <ReservationTableCell
        reservation={row.original}
        tablesById={table.options.meta!.tablesById}
        list={table.options.meta!.list}
      />
    ),
  }),
  helper.display({
    id: "status",
    size: 128,
    minSize: 96,
    cell: ({ row, table }) => (
      <ReservationStatusCell
        reservation={row.original}
        list={table.options.meta!.list}
      />
    ),
  }),
  helper.display({
    id: "createdAt",
    size: 160,
    minSize: 120,
    cell: ({ row }) => <ReservationCreatedAtCell reservation={row.original} />,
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
        <ReservationActionsCell
          reservation={row.original}
          list={meta.list}
          canUpdate={meta.canUpdate}
          canDelete={meta.canDelete}
          canViewActivity={meta.canViewActivity}
          onEdit={meta.onEdit}
          onSeat={meta.onSeat}
          onTransition={meta.onTransition}
          onDelete={meta.onDelete}
          onHistory={meta.onHistory}
        />
      );
    },
  }),
]);

function ReservationGuestNameCell({
  reservation,
}: {
  reservation: Reservation;
}) {
  return (
    <div className="min-w-0">
      <span className="block truncate font-medium">{reservation.guestName}</span>
      {reservation.notes ? (
        <span className="block truncate text-xs text-muted-foreground">
          {reservation.notes}
        </span>
      ) : null}
    </div>
  );
}

function ReservationGuestPhoneCell({
  reservation,
}: {
  reservation: Reservation;
}) {
  return (
    <span
      dir="ltr"
      className="block truncate text-muted-foreground tabular-nums"
    >
      {reservation.guestPhone ?? "—"}
    </span>
  );
}

function ReservationPartySizeCell({
  reservation,
}: {
  reservation: Reservation;
}) {
  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {reservation.partySize}
    </span>
  );
}

function ReservationScheduledForCell({
  reservation,
}: {
  reservation: Reservation;
}) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(
        dateFns.parseISO(reservation.scheduledFor),
        "d MMMM yyyy, HH:mm",
        { locale: dateFns.locale }
      )}
    </span>
  );
}

function ReservationTableCell({
  reservation,
  tablesById,
  list,
}: {
  reservation: Reservation;
  tablesById: Map<string, FloorTable>;
  list: ReservationsDictionary["list"];
}) {
  const table = tablesById.get(reservation.tableId ?? "");

  return (
    <span className="block truncate text-muted-foreground">
      {table
        ? table.name
        : reservation.tableId
          ? "—"
          : list.noTable}
    </span>
  );
}

function ReservationStatusCell({
  reservation,
  list,
}: {
  reservation: Reservation;
  list: ReservationsDictionary["list"];
}) {
  const variant =
    reservation.status === "seated"
      ? "default"
      : reservation.status === "confirmed"
        ? "secondary"
        : "outline";

  return (
    <Badge
      variant={variant}
      className={cn(
        (reservation.status === "cancelled" ||
          reservation.status === "no_show") &&
          "text-muted-foreground"
      )}
    >
      {list.status[reservation.status]}
    </Badge>
  );
}

function ReservationCreatedAtCell({
  reservation,
}: {
  reservation: Reservation;
}) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(reservation.createdAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function ReservationActionsCell({
  reservation,
  list,
  canUpdate,
  canDelete,
  canViewActivity,
  onEdit,
  onSeat,
  onTransition,
  onDelete,
  onHistory,
}: {
  reservation: Reservation;
  list: ReservationsDictionary["list"];
  canUpdate: boolean;
  canDelete: boolean;
  canViewActivity: boolean;
  onEdit: (reservation: Reservation) => void;
  onSeat: (reservation: Reservation) => void;
  onTransition: (reservation: Reservation, status: TransitionStatus) => void;
  onDelete: (reservation: Reservation) => void;
  onHistory: (reservation: Reservation) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const isTerminal = TERMINAL_STATUSES.has(reservation.status);
  const canAct = canUpdate && !isTerminal;

  if (!canAct && !canDelete && !canViewActivity) return null;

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
        {canViewActivity ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onHistory(reservation)}
          >
            <HistoryIcon />
            {list.rowMenu.history}
          </DropdownMenuItem>
        ) : null}
        {canAct ? (
          <>
            <DropdownMenuItem
              className="min-h-9"
              onClick={() => onEdit(reservation)}
            >
              <PencilIcon />
              {list.rowMenu.edit}
            </DropdownMenuItem>
            {reservation.status === "confirmed" ? (
              <DropdownMenuItem
                className="min-h-9"
                onClick={() => onSeat(reservation)}
              >
                <ArmchairIcon />
                {list.rowMenu.seat}
              </DropdownMenuItem>
            ) : null}
            {reservation.status === "pending" ? (
              <DropdownMenuItem
                className="min-h-9"
                onClick={() => onTransition(reservation, "confirmed")}
              >
                <CheckIcon />
                {list.rowMenu.confirm}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className="min-h-9"
              onClick={() => onTransition(reservation, "cancelled")}
            >
              <XIcon />
              {list.rowMenu.cancel}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-9"
              onClick={() => onTransition(reservation, "no_show")}
            >
              <UserXIcon />
              {list.rowMenu.noShow}
            </DropdownMenuItem>
          </>
        ) : null}
        {canDelete ? (
          <DropdownMenuItem
            className="min-h-9"
            variant="destructive"
            onClick={() => onDelete(reservation)}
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
 * Row renderer through the TanStack cell model with sticky pinned cells.
 */
function ReservationRow({
  row,
  table,
}: {
  row: Row<typeof features, Reservation>;
  table: ReactTable<typeof features, Reservation>;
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
              // The actions button fills the cell height; no cell padding.
              cell.column.id === "actions" && "p-0",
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

function getStatusFilterLabel(
  value: StatusFilterValue,
  list: ReservationsDictionary["list"],
): string {
  if (value === "all") return list.statusFilter.all;

  return list.status[value];
}

function ReservationsList({ dictionary, className, ...props }: ReservationsListProps) {
  const list = dictionary.list;
  const toasts = dictionary.toasts;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [statusFilter, setStatusFilter] = React.useState<StatusFilterValue>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editReservation, setEditReservation] =
    React.useState<Reservation | null>(null);
  const [seatReservation_, setSeatReservation] =
    React.useState<Reservation | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Reservation | null>(
    null
  );
  const [historyTarget, setHistoryTarget] = React.useState<Reservation | null>(
    null
  );

  const reservationsQuery = useQuery({
    queryKey: [RESERVATIONS_PATH],
    queryFn: getReservations,
  });

  // The tables feed the table-name column and both table pickers; the
  // query key is shared with the floor pages, so one fetch serves both.
  const tablesQuery = useQuery({
    queryKey: [FLOOR_TABLES_PATH],
    queryFn: getTables,
  });

  const reservations = reservationsQuery.data?.reservations ?? null;
  const tables = tablesQuery.data?.tables ?? null;

  const canCreate = canWorkspace("floor:reservation:create");
  const canUpdate = canWorkspace("floor:reservation:update");
  const canDelete = canWorkspace("floor:reservation:delete");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = reservationsQuery.isError
    ? getReservationsErrorStatus(reservationsQuery.error)
    : null;

  const isListLoading = reservationsQuery.isLoading || tablesQuery.isLoading;
  const isFetching = reservationsQuery.isFetching || tablesQuery.isFetching;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = statusFilter !== "all" || search !== "";

  const tablesById = React.useMemo(() => {
    const map = new Map<string, FloorTable>();

    for (const table of tables ?? []) {
      map.set(table.id, table);
    }

    return map;
  }, [tables]);

  // Free, active, unmerged tables — the engine's precondition for seating.
  const freeTables = React.useMemo(
    () =>
      (tables ?? []).filter(
        (table) =>
          table.isActive &&
          table.state === "free" &&
          table.mergedIntoId === null
      ),
    [tables],
  );

  const visibleReservations = React.useMemo(() => {
    if (reservations === null) return [];

    return reservations.filter((reservation) => {
      if (statusFilter !== "all" && reservation.status !== statusFilter) {
        return false;
      }

      if (!search) return true;

      return (
        reservation.guestName.toLowerCase().includes(search) ||
        (reservation.guestPhone ?? "").toLowerCase().includes(search)
      );
    });
  }, [reservations, statusFilter, search]);

  const transitionMutation = useMutation({
    mutationFn: (input: { reservation: Reservation; status: TransitionStatus }) =>
      updateReservation(input.reservation.id, { status: input.status }),
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });
      toast.success(
        input.status === "confirmed"
          ? toasts.confirmed
          : input.status === "cancelled"
            ? toasts.cancelled
            : toasts.noShow
      );
    },
    onError: (error) => {
      const status = getUpdateReservationErrorStatus(error);

      if (status === 409) {
        toast.error(toasts.errors.conflict);
        queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });

        return;
      }

      if (status === 403) {
        toast.error(toasts.errors.forbidden);

        return;
      }

      if (status === 404) {
        toast.error(toasts.errors.notFound);
        queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });

        return;
      }

      toast.error(toasts.errors.generic);
    },
  });

  const seatMutation = useMutation({
    mutationFn: (input: { reservation: Reservation; body: SeatReservationBody }) =>
      seatReservation(input.reservation.id, input.body),
    onSuccess: () => {
      // Seating also occupies the table, so both caches go stale.
      queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });
      queryClient.invalidateQueries({ queryKey: [FLOOR_TABLES_PATH] });
      toast.success(toasts.seated);
      setSeatReservation(null);
    },
    onError: (error) => {
      const status = getSeatReservationErrorStatus(error);

      if (status === 409) {
        toast.error(toasts.errors.seatConflict);
        queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });
        queryClient.invalidateQueries({ queryKey: [FLOOR_TABLES_PATH] });

        return;
      }

      if (status === 400) {
        toast.error(toasts.errors.invalid);

        return;
      }

      if (status === 403) {
        toast.error(toasts.errors.forbidden);

        return;
      }

      if (status === 404) {
        toast.error(toasts.errors.notFound);
        queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });

        return;
      }

      toast.error(toasts.errors.generic);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (reservationId: string) => deleteReservation(reservationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });
      toast.success(toasts.deleted);
      setDeleteTarget(null);
    },
    onError: (error) => {
      const status = getDeleteReservationErrorStatus(error);

      if (status === 404) {
        toast.error(toasts.errors.notFound);
        queryClient.invalidateQueries({ queryKey: [RESERVATIONS_PATH] });

        return;
      }

      if (status === 403) {
        toast.error(toasts.errors.forbidden);

        return;
      }

      toast.error(toasts.errors.generic);
    },
  });

  const statusFilterOptions = React.useMemo(
    () =>
      STATUS_FILTER_VALUES.map((value) => ({
        value,
        label: getStatusFilterLabel(value, list),
      })),
    [list],
  );

  const statusFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(statusFilterOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [statusFilterOptions],
  );

  const headerLabels: Record<string, string> = { ...list.columns };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleReservations,
    // Stable identity, not the default index, so React keys rows by the
    // reservation id and any row-model churn keeps row components stable.
    getRowId: (row) => row.id,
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
      tablesById,
      canUpdate,
      canDelete,
      canViewActivity,
      onEdit: setEditReservation,
      onSeat: setSeatReservation,
      onTransition: (target, status) =>
        transitionMutation.mutate({ reservation: target, status }),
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
        {reservations !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {reservations.length}
          </Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full gap-2 lg:w-auto">
          <Combobox
            items={statusFilterItems}
            value={statusFilter}
            onValueChange={(value) =>
              setStatusFilter((value ?? "all") as StatusFilterValue)
            }
          >
            <ComboboxInput
              className="min-w-0 flex-1 lg:w-56 lg:flex-none"
              disabled={isListLoading}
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
                    onClick={() => reservationsQuery.refetch()}
                  />
                }
              >
                <RefreshCwIcon
                  className={cn(reservationsQuery.isFetching && "animate-spin")}
                />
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
              disabled={isListLoading}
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
        {isListLoading || isFetching ? (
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
            {isListLoading ? (
              Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
                <TableRow key={`loading-${index}`} className="divide-x">
                  <TableCell colSpan={columnCount}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : reservationsQuery.isError ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {firstErrorStatus === 401 || firstErrorStatus === 403
                      ? toasts.errors.forbidden
                      : toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : visibleReservations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <ReservationRow key={row.id} row={row} table={table} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <ReservationDialog
        open={isCreateOpen || editReservation !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditReservation(null);
          }
        }}
        reservation={editReservation}
        tables={tables ?? []}
        dictionary={dictionary}
      />
      <SeatReservationDialog
        key={seatReservation_?.id ?? "closed"}
        open={seatReservation_ !== null}
        onOpenChange={(open) => {
          if (!open) setSeatReservation(null);
        }}
        reservation={seatReservation_}
        freeTables={freeTables}
        dictionary={dictionary}
        isPending={seatMutation.isPending}
        onConfirm={(body) =>
          seatReservation_ &&
          seatMutation.mutate({ reservation: seatReservation_, body })
        }
      />
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="reservation"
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

export type { ReservationsListProps };
export { ReservationsList };
