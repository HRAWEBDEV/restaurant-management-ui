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
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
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

import type { InventorySupplier } from "../schemas/inventory-supplier-schema";
import {
  INVENTORY_SUPPLIERS_PATH,
  getSuppliers,
  getSuppliersErrorStatus,
  getUpdateSupplierErrorStatus,
  updateSupplier,
} from "../services/inventory-supplier-service";
import type {
  UpdateSupplierErrorStatus,
} from "../services/inventory-supplier-service";
import { SupplierDialog } from "./SupplierDialog";
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";

type SuppliersListProps = {
  dictionary: InventoryDictionary["suppliers"];
} & React.ComponentProps<"div">;

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (actions stays). */
const COLUMN_MANAGER_IDS = ["name", "email", "phone", "state"] as const;

/** Fixed width for the column that is not resizable. */
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["actions"]);

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type SuppliersTableMeta = {
  list: InventoryDictionary["suppliers"]["list"];
  canUpdate: boolean;
  canViewActivity: boolean;
  onEdit: (supplier: InventorySupplier) => void;
  onDeactivate: (supplier: InventorySupplier) => void;
  onReactivate: (supplier: InventorySupplier) => void;
  onHistory: (supplier: InventorySupplier) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as SuppliersTableMeta,
});
const helper = createColumnHelper<typeof features, InventorySupplier>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The actions column keeps a fixed width, is not pinnable, and is always
 * pinned to the end region. Cells resolve per-render state (dictionary,
 * permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "name",
    size: 200,
    minSize: 120,
    cell: ({ row }) => <SupplierNameCell supplier={row.original} />,
  }),
  helper.display({
    id: "email",
    size: 200,
    minSize: 140,
    cell: ({ row, table }) => (
      <SupplierEmailCell
        supplier={row.original}
        noEmailLabel={table.options.meta!.list.noEmail}
      />
    ),
  }),
  helper.display({
    id: "phone",
    size: 160,
    minSize: 120,
    cell: ({ row, table }) => (
      <SupplierPhoneCell
        supplier={row.original}
        noPhoneLabel={table.options.meta!.list.noPhone}
      />
    ),
  }),
  helper.display({
    id: "state",
    size: 110,
    minSize: 90,
    cell: ({ row, table }) => (
      <SupplierStateCell
        supplier={row.original}
        list={table.options.meta!.list}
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
        <SupplierActionsCell
          supplier={row.original}
          list={meta.list}
          canUpdate={meta.canUpdate}
          canViewActivity={meta.canViewActivity}
          onEdit={meta.onEdit}
          onDeactivate={meta.onDeactivate}
          onReactivate={meta.onReactivate}
          onHistory={meta.onHistory}
        />
      );
    },
  }),
]);

function SupplierNameCell({ supplier }: { supplier: InventorySupplier }) {
  return (
    <span className={cn("truncate font-medium", !supplier.isActive && "text-muted-foreground")}>
      {supplier.name}
    </span>
  );
}

function SupplierEmailCell({
  supplier,
  noEmailLabel,
}: {
  supplier: InventorySupplier;
  noEmailLabel: string;
}) {
  return (
    <span className="block truncate text-muted-foreground" dir="ltr">
      {supplier.email ?? noEmailLabel}
    </span>
  );
}

function SupplierPhoneCell({
  supplier,
  noPhoneLabel,
}: {
  supplier: InventorySupplier;
  noPhoneLabel: string;
}) {
  return (
    <span className="block truncate text-muted-foreground tabular-nums" dir="ltr">
      {supplier.phone ?? noPhoneLabel}
    </span>
  );
}

function SupplierStateCell({
  supplier,
  list,
}: {
  supplier: InventorySupplier;
  list: InventoryDictionary["suppliers"]["list"];
}) {
  return supplier.isActive ? (
    <Badge variant="secondary">{list.active}</Badge>
  ) : (
    <Badge variant="outline">{list.archived}</Badge>
  );
}

function SupplierActionsCell({
  supplier,
  list,
  canUpdate,
  canViewActivity,
  onEdit,
  onDeactivate,
  onReactivate,
  onHistory,
}: {
  supplier: InventorySupplier;
  list: InventoryDictionary["suppliers"]["list"];
  canUpdate: boolean;
  canViewActivity: boolean;
  onEdit: (supplier: InventorySupplier) => void;
  onDeactivate: (supplier: InventorySupplier) => void;
  onReactivate: (supplier: InventorySupplier) => void;
  onHistory: (supplier: InventorySupplier) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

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
      <DropdownMenuContent align={menuAlign} className="w-40">
        {canUpdate ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onEdit(supplier)}
          >
            <PencilIcon />
            {list.rowMenu.edit}
          </DropdownMenuItem>
        ) : null}
        {canUpdate ? (
          supplier.isActive ? (
            <DropdownMenuItem
              className="min-h-9"
              variant="destructive"
              onClick={() => onDeactivate(supplier)}
            >
              <Trash2Icon />
              {list.rowMenu.deactivate}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              className="min-h-9"
              onClick={() => onReactivate(supplier)}
            >
              <RefreshCwIcon />
              {list.rowMenu.reactivate}
            </DropdownMenuItem>
          )
        ) : null}
        {canViewActivity ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onHistory(supplier)}
          >
            <HistoryIcon />
            {list.rowMenu.history}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SuppliersList({
  dictionary,
  className,
  ...props
}: SuppliersListProps) {
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editSupplier, setEditSupplier] =
    React.useState<InventorySupplier | null>(null);
  const [deactivateTarget, setDeactivateTarget] =
    React.useState<InventorySupplier | null>(null);
  const [historyTarget, setHistoryTarget] =
    React.useState<InventorySupplier | null>(null);
  // TanStack row selection, keyed by the stable row (supplier) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchSuppliers,
  } = useQuery({
    queryKey: [INVENTORY_SUPPLIERS_PATH],
    queryFn: getSuppliers,
  });

  const suppliers = data?.suppliers ?? null;

  const canCreate = canWorkspace("inventory:supplier:create");
  const canUpdate = canWorkspace("inventory:supplier:update");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = isError ? getSuppliersErrorStatus(error) : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = search !== "";

  const visibleSuppliers = React.useMemo(() => {
    if (suppliers === null) return [];

    if (!search) return suppliers;

    return suppliers.filter(
      (supplier) =>
        supplier.name.toLowerCase().includes(search) ||
        (supplier.email ?? "").toLowerCase().includes(search) ||
        (supplier.phone ?? "").includes(search)
    );
  }, [suppliers, search]);

  const toggleActiveMutation = useMutation({
    mutationFn: (input: { supplierId: string; isActive: boolean }) =>
      updateSupplier(input.supplierId, { isActive: input.isActive }),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: [INVENTORY_SUPPLIERS_PATH] });

      if (!data.supplier) {
        toast.error(dictionary.toasts.errors.notFound);
        setDeactivateTarget(null);

        return;
      }

      toast.success(
        variables.isActive
          ? dictionary.toasts.reactivated
          : dictionary.toasts.deactivated
      );
      setDeactivateTarget(null);
    },
    onError: (toggleError) => {
      const status: UpdateSupplierErrorStatus | null =
        getUpdateSupplierErrorStatus(toggleError);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.nameConflict);

        return;
      }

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

  const headerLabels: Record<string, string> = { ...list.columns };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleSuppliers,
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
      onEdit: setEditSupplier,
      onDeactivate: setDeactivateTarget,
      onHistory: setHistoryTarget,
      onReactivate: (supplier) =>
        toggleActiveMutation.mutate({
          supplierId: supplier.id,
          isActive: true,
        }),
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
        {suppliers !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {suppliers.length}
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
                    onClick={() => refetchSuppliers()}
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
            ) : visibleSuppliers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <SupplierRow key={row.id} row={row} table={table} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <SupplierDialog
        open={isCreateOpen || editSupplier !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditSupplier(null);
          }
        }}
        supplier={editSupplier}
        dictionary={dictionary}
      />
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="supplier"
          entityId={historyTarget.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
      <AlertDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>
              {dictionary.deactivateDialog.title}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dictionary.deactivateDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={toggleActiveMutation.isPending}>
              {dictionary.deactivateDialog.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={toggleActiveMutation.isPending}
              onClick={() =>
                deactivateTarget &&
                toggleActiveMutation.mutate({
                  supplierId: deactivateTarget.id,
                  isActive: false,
                })
              }
            >
              {toggleActiveMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <Trash2Icon />
              )}
              {dictionary.deactivateDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * Plain row renderer: suppliers are name-ordered by the engine — no drag
 * ordering.
 */
function SupplierRow({
  row,
  table,
}: {
  row: Row<typeof features, InventorySupplier>;
  table: ReactTable<typeof features, InventorySupplier>;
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

export type { SuppliersListProps };
export { SuppliersList };
