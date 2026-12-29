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
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  EllipsisVerticalIcon,
  HistoryIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { toast } from "sonner";

import type { Dictionary as FloorDictionary } from "@/internalization/dictionaries/floor/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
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

import type { FloorTable } from "../schemas/floor-table-schema";
import {
  FLOOR_SECTIONS_PATH,
  FLOOR_TABLES_PATH,
  deleteTable,
  getDeleteTableErrorStatus,
  getRestoreTableErrorStatus,
  getSections,
  getTables,
  getTablesErrorStatus,
  restoreTable,
} from "../services/floor-service";
import { TableDialog } from "./TableDialog";

type TablesListProps = {
  dictionary: FloorDictionary["tables"];
} & React.ComponentProps<"div">;

type StatusFilterValue = "all" | "active" | "archived";

const STATUS_FILTER_VALUES: StatusFilterValue[] = ["all", "active", "archived"];

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (actions stays). */
const COLUMN_MANAGER_IDS = [
  "name",
  "section",
  "seatCount",
  "state",
  "status",
  "createdAt",
] as const;

/** Fixed width for the actions column, which is not resizable. */
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["actions", "status"]);

/** Which table states still allow archiving (the engine 409s otherwise). */
function isTableArchivable(table: FloorTable): boolean {
  return table.state === "free" && table.mergedIntoId === null;
}

const STATE_BADGE_VARIANT: Record<
  FloorTable["state"],
  "default" | "secondary" | "outline"
> = {
  free: "outline",
  seated: "secondary",
  ordered: "default",
  bill_requested: "default",
  dirty: "secondary",
};

const STATE_LABEL_KEYS: Record<
  FloorTable["state"],
  keyof FloorDictionary["tables"]["list"]["state"]
> = {
  free: "free",
  seated: "seated",
  ordered: "ordered",
  bill_requested: "billRequested",
  dirty: "dirty",
};

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type TablesTableMeta = {
  list: FloorDictionary["tables"]["list"];
  /** Section id → name, resolved from the workspace's sections. */
  sectionNames: Map<string, string>;
  canUpdate: boolean;
  canDelete: boolean;
  canRestore: boolean;
  canViewActivity: boolean;
  onEdit: (table: FloorTable) => void;
  onArchive: (table: FloorTable) => void;
  onRestore: (table: FloorTable) => void;
  onHistory: (table: FloorTable) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as TablesTableMeta,
});
const helper = createColumnHelper<typeof features, FloorTable>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The actions column keeps a fixed width, is not pinnable and is always
 * pinned to the end region. Cells resolve per-render state (dictionary,
 * permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "name",
    size: 220,
    minSize: 120,
    cell: ({ row, table }) => (
      <TableNameCell table={row.original} list={table.options.meta!.list} />
    ),
  }),
  helper.display({
    id: "section",
    size: 160,
    minSize: 112,
    cell: ({ row, table }) => (
      <TableSectionCell
        table={row.original}
        sectionNames={table.options.meta!.sectionNames}
        noSection={table.options.meta!.list.noSection}
      />
    ),
  }),
  helper.display({
    id: "seatCount",
    size: 96,
    minSize: 72,
    cell: ({ row }) => <TableSeatCountCell table={row.original} />,
  }),
  helper.display({
    id: "state",
    size: 144,
    minSize: 112,
    cell: ({ row, table }) => (
      <TableStateCell table={row.original} list={table.options.meta!.list} />
    ),
  }),
  helper.display({
    id: "status",
    size: 112,
    minSize: 88,
    cell: ({ row, table }) => (
      <TableStatusCell table={row.original} list={table.options.meta!.list} />
    ),
  }),
  helper.display({
    id: "createdAt",
    size: 160,
    minSize: 120,
    cell: ({ row }) => <TableCreatedAtCell table={row.original} />,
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
        <TableActionsCell
          table={row.original}
          list={meta.list}
          canUpdate={meta.canUpdate}
          canDelete={meta.canDelete}
          canRestore={meta.canRestore}
          canViewActivity={meta.canViewActivity}
          onEdit={meta.onEdit}
          onArchive={meta.onArchive}
          onRestore={meta.onRestore}
          onHistory={meta.onHistory}
        />
      );
    },
  }),
]);

function TableNameCell({
  table,
  list,
}: {
  table: FloorTable;
  list: FloorDictionary["tables"]["list"];
}) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <span
        className={cn(
          "truncate font-medium",
          !table.isActive && "text-muted-foreground",
        )}
      >
        {table.name}
      </span>
      {table.mergedIntoId ? (
        <Badge variant="outline" className="text-muted-foreground">
          {list.mergedBadge}
        </Badge>
      ) : null}
    </div>
  );
}

function TableSectionCell({
  table,
  sectionNames,
  noSection,
}: {
  table: FloorTable;
  sectionNames: Map<string, string>;
  noSection: string;
}) {
  const sectionName = table.sectionId
    ? (sectionNames.get(table.sectionId) ?? noSection)
    : noSection;

  return (
    <span
      className={cn(
        "whitespace-nowrap",
        table.sectionId === null && "text-muted-foreground",
      )}
    >
      {sectionName}
    </span>
  );
}

function TableSeatCountCell({ table }: { table: FloorTable }) {
  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {table.seatCount}
    </span>
  );
}

function TableStateCell({
  table,
  list,
}: {
  table: FloorTable;
  list: FloorDictionary["tables"]["list"];
}) {
  return (
    <Badge variant={STATE_BADGE_VARIANT[table.state]}>
      {list.state[STATE_LABEL_KEYS[table.state]]}
    </Badge>
  );
}

function TableStatusCell({
  table,
  list,
}: {
  table: FloorTable;
  list: FloorDictionary["tables"]["list"];
}) {
  return (
    <Badge variant={table.isActive ? "secondary" : "outline"}>
      {list.status[table.isActive ? "active" : "archived"]}
    </Badge>
  );
}

function TableCreatedAtCell({ table }: { table: FloorTable }) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(table.createdAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function TableActionsCell({
  table,
  list,
  canUpdate,
  canDelete,
  canRestore,
  canViewActivity,
  onEdit,
  onArchive,
  onRestore,
  onHistory,
}: {
  table: FloorTable;
  list: FloorDictionary["tables"]["list"];
  canUpdate: boolean;
  canDelete: boolean;
  canRestore: boolean;
  canViewActivity: boolean;
  onEdit: (table: FloorTable) => void;
  onArchive: (table: FloorTable) => void;
  onRestore: (table: FloorTable) => void;
  onHistory: (table: FloorTable) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  if (!canUpdate && !canDelete && !canRestore && !canViewActivity) return null;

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
          <DropdownMenuItem className="min-h-9" onClick={() => onEdit(table)}>
            <PencilIcon />
            {list.rowMenu.edit}
          </DropdownMenuItem>
        ) : null}
        {table.isActive && isTableArchivable(table) && canDelete ? (
          <DropdownMenuItem
            className="min-h-9"
            variant="destructive"
            onClick={() => onArchive(table)}
          >
            <ArchiveIcon />
            {list.rowMenu.archive}
          </DropdownMenuItem>
        ) : null}
        {!table.isActive && canRestore ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onRestore(table)}
          >
            <ArchiveRestoreIcon />
            {list.rowMenu.restore}
          </DropdownMenuItem>
        ) : null}
        {canViewActivity ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onHistory(table)}>
            <HistoryIcon />
            {list.rowMenu.history}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Row renderer through the TanStack cell model, with sticky pinned cells.
 * Clicking anywhere on the row toggles its TanStack selection state; the
 * actions menu stops the click so opening it never (de)selects the row.
 */
function TableRowModel({
  row,
  table,
}: {
  row: Row<typeof features, FloorTable>;
  table: ReactTable<typeof features, FloorTable>;
}) {
  const isSelected = row.getIsSelected();

  return (
    <TableRow
      className={cn(
        "cursor-pointer select-none divide-x",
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

function getStatusFilterLabel(
  value: StatusFilterValue,
  list: FloorDictionary["tables"]["list"],
): string {
  if (value === "all") return list.statusFilter.all;

  return list.status[value];
}

function TablesList({ dictionary, className, ...props }: TablesListProps) {
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [statusFilter, setStatusFilter] = React.useState<StatusFilterValue>("all");
  const [sectionFilter, setSectionFilter] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editTable, setEditTable] = React.useState<FloorTable | null>(null);
  const [archiveTarget, setArchiveTarget] = React.useState<FloorTable | null>(null);
  const [historyTarget, setHistoryTarget] = React.useState<FloorTable | null>(null);
  // TanStack row selection, keyed by the stable row (table) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const {
    data: tablesData,
    isLoading: isLoadingTables,
    isError: isTablesError,
    error: tablesError,
    isFetching: isFetchingTables,
    refetch: refetchTables,
  } = useQuery({
    queryKey: [FLOOR_TABLES_PATH],
    queryFn: getTables,
  });

  // Sections back the section column, the section filter and the create/edit
  // dialog's section select; they live on their own tenant-scoped key.
  const {
    data: sectionsData,
    isLoading: isLoadingSections,
    isFetching: isFetchingSections,
    refetch: refetchSections,
  } = useQuery({
    queryKey: [FLOOR_SECTIONS_PATH],
    queryFn: getSections,
  });

  const tables = tablesData?.tables ?? null;
  const sections = sectionsData?.sections ?? null;

  const canCreate = canWorkspace("floor:table:create");
  const canUpdate = canWorkspace("floor:table:update");
  const canDelete = canWorkspace("floor:table:delete");
  const canRestore = canWorkspace("floor:table:restore");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = isTablesError
    ? getTablesErrorStatus(tablesError)
    : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive =
    statusFilter !== "all" || sectionFilter !== "all" || search !== "";

  const sectionNames = React.useMemo(
    () =>
      new Map(
        (sections ?? []).map((section) => [section.id, section.name] as const),
      ),
    [sections],
  );

  const visibleTables = React.useMemo(() => {
    if (tables === null) return [];

    return tables.filter((table) => {
      if (
        sectionFilter !== "all" &&
        table.sectionId !== sectionFilter
      ) {
        return false;
      }

      if (
        statusFilter !== "all" &&
        table.isActive !== (statusFilter === "active")
      ) {
        return false;
      }

      if (!search) return true;

      return table.name.toLowerCase().includes(search);
    });
  }, [tables, sectionFilter, statusFilter, search]);

  function handleReload() {
    refetchTables();
    refetchSections();
  }

  const archiveMutation = useMutation({
    mutationFn: (tableId: string) => deleteTable(tableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [FLOOR_TABLES_PATH] });
      toast.success(dictionary.toasts.archived);
      setArchiveTarget(null);
    },
    onError: (archiveError) => {
      const status: ReturnType<typeof getDeleteTableErrorStatus> =
        getDeleteTableErrorStatus(archiveError);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.tableInUse);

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

  const restoreMutation = useMutation({
    mutationFn: (tableId: string) => restoreTable(tableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [FLOOR_TABLES_PATH] });
      toast.success(dictionary.toasts.restored);
    },
    onError: (restoreError) => {
      const status = getRestoreTableErrorStatus(restoreError);

      if (status === 409) {
        // The table was archived while merged into another one; only the
        // split of the parent can restore it.
        toast.error(dictionary.toasts.errors.restoreBlocked);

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

  const sectionFilterOptions = React.useMemo(
    () => [
      { value: "all", label: list.sectionFilter.all },
      ...(sections ?? []).map((section) => ({
        value: section.id,
        label: section.name,
      })),
    ],
    [sections, list],
  );

  const sectionFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(sectionFilterOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [sectionFilterOptions],
  );

  const headerLabels: Record<string, string> = {
    ...list.columns,
  };

  const meta: TablesTableMeta = {
    list,
    sectionNames,
    canUpdate,
    canDelete,
    canRestore,
    canViewActivity,
    onEdit: setEditTable,
    onArchive: setArchiveTarget,
    onRestore: (target) => restoreMutation.mutate(target.id),
    onHistory: setHistoryTarget,
  };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleTables,
    // Stable identity, not the default index, so React keys rows by the
    // table id and any row-model churn keeps row components stable.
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
    meta,
  });

  const columnCount = table.getVisibleLeafColumns().length;
  const isLoading = isLoadingTables || isLoadingSections;
  const isFetching = isFetchingTables || isFetchingSections;

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}
      {...props}
    >
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
        {tables !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {tables.length}
          </Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
          <Combobox
            items={statusFilterItems}
            value={statusFilter}
            onValueChange={(value) =>
              setStatusFilter((value ?? "all") as StatusFilterValue)
            }
          >
            <ComboboxInput
              className="min-w-0 flex-1 lg:w-44 lg:flex-none"
              disabled={isLoading}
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
          <Combobox
            items={sectionFilterItems}
            value={sectionFilter}
            onValueChange={(value) => setSectionFilter(value ?? "all")}
          >
            <ComboboxInput
              className="min-w-0 flex-1 lg:w-48 lg:flex-none"
              disabled={isLoading}
              placeholder={list.sectionFilter.label}
              aria-label={list.sectionFilter.label}
              showClear
            />
            <ComboboxContent>
              <ComboboxList>
                {sectionFilterOptions.map((option) => (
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
                    onClick={handleReload}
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
            ) : isTablesError ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {firstErrorStatus === 401 || firstErrorStatus === 403
                      ? dictionary.toasts.errors.forbidden
                      : dictionary.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : visibleTables.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRowModel key={row.id} row={row} table={table} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <TableDialog
        open={isCreateOpen || editTable !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditTable(null);
          }
        }}
        table={editTable}
        sections={sections ?? []}
        dictionary={dictionary}
      />
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="floor_table"
          entityId={historyTarget.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
      <AlertDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <ArchiveIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>{dictionary.archiveDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {dictionary.archiveDialog.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archiveMutation.isPending}>
              {dictionary.archiveDialog.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={archiveMutation.isPending}
              onClick={() =>
                archiveTarget && archiveMutation.mutate(archiveTarget.id)
              }
            >
              {archiveMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <ArchiveIcon />
              )}
              {dictionary.archiveDialog.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export type { TablesListProps };
export { TablesList };
