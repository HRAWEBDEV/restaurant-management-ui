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
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import type { DragEndEvent } from "@dnd-kit/react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  EllipsisVerticalIcon,
  GripVerticalIcon,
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

import type { FloorSection } from "../schemas/floor-section-schema";
import {
  FLOOR_SECTIONS_PATH,
  deleteSection,
  getDeleteSectionErrorStatus,
  getReorderSectionsErrorStatus,
  getRestoreSectionErrorStatus,
  getSections,
  getSectionsErrorStatus,
  reorderSections,
  restoreSection,
} from "../services/floor-service";
import type {
  GetSectionsResponse,
  ReorderSectionsBody,
} from "../services/floor-service";
import { SectionDialog } from "./SectionDialog";

type SectionsListProps = {
  dictionary: FloorDictionary["sections"];
} & React.ComponentProps<"div">;

type StatusFilterValue = "all" | "active" | "archived";

const STATUS_FILTER_VALUES: StatusFilterValue[] = ["all", "active", "archived"];

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (drag handle and actions stay). */
const COLUMN_MANAGER_IDS = ["name", "position", "status", "createdAt"] as const;

/** Fixed widths for the two columns that are not resizable. */
const DRAG_HANDLE_COLUMN_WIDTH = 48;
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["handle", "actions", "status"]);

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type SectionsTableMeta = {
  list: FloorDictionary["sections"]["list"];
  canUpdate: boolean;
  canDelete: boolean;
  canRestore: boolean;
  canViewActivity: boolean;
  isDragEnabled: boolean;
  onEdit: (section: FloorSection) => void;
  onArchive: (section: FloorSection) => void;
  onRestore: (section: FloorSection) => void;
  onHistory: (section: FloorSection) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as SectionsTableMeta,
});
const helper = createColumnHelper<typeof features, FloorSection>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The actions column keeps a fixed width, is not pinnable and is always
 * pinned to the end region. Cells resolve per-render state (dictionary,
 * permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "handle",
    enableResizing: false,
    enablePinning: false,
    size: DRAG_HANDLE_COLUMN_WIDTH,
    // Rendered manually inside SortableSectionRow: the drag handle ref
    // comes from the row-level `useSortable` call.
    cell: () => null,
  }),
  helper.display({
    id: "name",
    size: 220,
    minSize: 120,
    cell: ({ row }) => <SectionNameCell section={row.original} />,
  }),
  helper.display({
    id: "position",
    size: 112,
    minSize: 88,
    cell: ({ row }) => <SectionPositionCell section={row.original} />,
  }),
  helper.display({
    id: "status",
    size: 112,
    minSize: 88,
    cell: ({ row, table }) => (
      <SectionStatusCell
        section={row.original}
        list={table.options.meta!.list}
      />
    ),
  }),
  helper.display({
    id: "createdAt",
    size: 160,
    minSize: 120,
    cell: ({ row }) => <SectionCreatedAtCell section={row.original} />,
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
        <SectionActionsCell
          section={row.original}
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

function SectionNameCell({ section }: { section: FloorSection }) {
  return (
    <span
      className={cn(
        "truncate font-medium",
        !section.isActive && "text-muted-foreground",
      )}
    >
      {section.name}
    </span>
  );
}

function SectionPositionCell({ section }: { section: FloorSection }) {
  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {section.position}
    </span>
  );
}

function SectionStatusCell({
  section,
  list,
}: {
  section: FloorSection;
  list: FloorDictionary["sections"]["list"];
}) {
  return (
    <Badge variant={section.isActive ? "secondary" : "outline"}>
      {list.status[section.isActive ? "active" : "archived"]}
    </Badge>
  );
}

function SectionCreatedAtCell({ section }: { section: FloorSection }) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(section.createdAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function SectionActionsCell({
  section,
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
  section: FloorSection;
  list: FloorDictionary["sections"]["list"];
  canUpdate: boolean;
  canDelete: boolean;
  canRestore: boolean;
  canViewActivity: boolean;
  onEdit: (section: FloorSection) => void;
  onArchive: (section: FloorSection) => void;
  onRestore: (section: FloorSection) => void;
  onHistory: (section: FloorSection) => void;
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
        {canViewActivity ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onHistory(section)}
          >
            <HistoryIcon />
            {list.rowMenu.history}
          </DropdownMenuItem>
        ) : null}
        {canUpdate ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onEdit(section)}>
            <PencilIcon />
            {list.rowMenu.edit}
          </DropdownMenuItem>
        ) : null}
        {section.isActive && canDelete ? (
          <DropdownMenuItem
            className="min-h-9"
            variant="destructive"
            onClick={() => onArchive(section)}
          >
            <ArchiveIcon />
            {list.rowMenu.archive}
          </DropdownMenuItem>
        ) : null}
        {!section.isActive && canRestore ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onRestore(section)}
          >
            <ArchiveRestoreIcon />
            {list.rowMenu.restore}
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
function SortableSectionRow({
  row,
  table,
}: {
  row: Row<typeof features, FloorSection>;
  table: ReactTable<typeof features, FloorSection>;
}) {
  const meta = row.table.options.meta as SectionsTableMeta;
  const list = meta.list;
  const isSelected = row.getIsSelected();
  const { ref, handleRef, isDragging } = useSortable({
    id: row.original.id,
    index: row.index,
    type: "section",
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
 * Moves one id between two indexes of the full id list — the reorder then
 * assigns positions 0..n-1 over this order (archived sections included).
 */
function moveIds(ids: string[], fromIndex: number, toIndex: number): string[] {
  const next = [...ids];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);

  return next;
}

function getStatusFilterLabel(
  value: StatusFilterValue,
  list: FloorDictionary["sections"]["list"],
): string {
  if (value === "all") return list.statusFilter.all;

  return list.status[value];
}

function SectionsList({ dictionary, className, ...props }: SectionsListProps) {
  const list = dictionary.list;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [statusFilter, setStatusFilter] = React.useState<StatusFilterValue>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editSection, setEditSection] = React.useState<FloorSection | null>(null);
  const [archiveTarget, setArchiveTarget] = React.useState<FloorSection | null>(null);
  const [historyTarget, setHistoryTarget] = React.useState<FloorSection | null>(null);
  // TanStack row selection, keyed by the stable row (section) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchSections,
  } = useQuery({
    queryKey: [FLOOR_SECTIONS_PATH],
    queryFn: getSections,
  });

  const sections = data?.sections ?? null;

  const canCreate = canWorkspace("floor:section:create");
  const canUpdate = canWorkspace("floor:section:update");
  const canDelete = canWorkspace("floor:section:delete");
  const canRestore = canWorkspace("floor:section:restore");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = isError ? getSectionsErrorStatus(error) : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = statusFilter !== "all" || search !== "";
  const isDragEnabled = canUpdate && !isFilterActive && !isLoading && !isError;

  const visibleSections = React.useMemo(() => {
    if (sections === null) return [];

    return sections
      .slice()
      .sort((a, b) => a.position - b.position)
      .filter((section) => {
        if (
          statusFilter !== "all" &&
          section.isActive !== (statusFilter === "active")
        ) {
          return false;
        }

        if (!search) return true;

        return section.name.toLowerCase().includes(search);
      });
  }, [sections, statusFilter, search]);

  const archiveMutation = useMutation({
    mutationFn: (sectionId: string) => deleteSection(sectionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [FLOOR_SECTIONS_PATH] });
      toast.success(dictionary.toasts.archived);
      setArchiveTarget(null);
    },
    onError: (archiveError) => {
      const status: ReturnType<typeof getDeleteSectionErrorStatus> =
        getDeleteSectionErrorStatus(archiveError);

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
    mutationFn: (sectionId: string) => restoreSection(sectionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [FLOOR_SECTIONS_PATH] });
      toast.success(dictionary.toasts.restored);
    },
    onError: (restoreError) => {
      const status = getRestoreSectionErrorStatus(restoreError);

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
    mutationFn: (input: ReorderSectionsBody) => reorderSections(input),
    onSuccess: (data) => {
      // The engine answers with the reordered rows; write them through so
      // the position column and a following drag read the authoritative
      // state even before the invalidation settles.
      queryClient.setQueryData<GetSectionsResponse>(
        [FLOOR_SECTIONS_PATH],
        data,
      );
      toast.success(dictionary.toasts.reordered);
    },
    onError: (reorderError) => {
      const status = getReorderSectionsErrorStatus(reorderError);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.staleOrder);
      } else if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);
      } else {
        toast.error(dictionary.toasts.errors.generic);
      }

      // A rejected reorder never silently keeps the optimistic order.
      queryClient.invalidateQueries({ queryKey: [FLOOR_SECTIONS_PATH] });
    },
  });

  function handleDragEnd(event: DragEndEvent) {
    if (event.canceled || sections === null) return;

    // With optimistic sorting (on by default) source and target refer to the
    // same element during a drag — the move is read from the source's
    // initialIndex → index delta instead of comparing ids.
    const { source } = event.operation;

    if (!isSortable(source)) return;

    const { initialIndex, index } = source;

    if (initialIndex === index) return;

    // The list is position ordered (dragging is disabled while filters are
    // active, so the visible rows are the whole workspace list).
    const nextIds = moveIds(
      visibleSections.map((section) => section.id),
      initialIndex,
      index,
    );

    // Optimistic: commit the new order and positions to the cache, then let
    // the engine confirm; a failure restores the server order by
    // invalidation.
    queryClient.setQueryData<GetSectionsResponse>(
      [FLOOR_SECTIONS_PATH],
      (previous) =>
        previous
          ? {
              sections: nextIds.flatMap((id, position) => {
                const section = previous.sections.find(
                  (candidate) => candidate.id === id,
                );

                return section ? [{ ...section, position }] : [];
              }),
            }
          : previous,
    );

    // The engine rewrites positions 0..n-1 from the full ordered id list —
    // archived sections included (dragging is disabled while filters are
    // active, so the visible rows are the whole workspace list).
    reorderMutation.mutate({ sectionIds: nextIds });
  }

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

  const headerLabels: Record<string, string> = {
    handle: list.dragHandle,
    ...list.columns,
  };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleSections,
    // Stable identity, not the default index, so React keys rows by the
    // section id and any row-model churn keeps row components stable.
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
      canRestore,
      canViewActivity,
      isDragEnabled,
      onEdit: setEditSection,
      onArchive: setArchiveTarget,
      onRestore: (target) => restoreMutation.mutate(target.id),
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
        {sections !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {sections.length}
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
                    onClick={() => refetchSections()}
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
            ) : visibleSections.length === 0 ? (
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
                  <SortableSectionRow key={row.id} row={row} table={table} />
                ))}
              </DragDropProvider>
            )}
          </TableBody>
        </Table>
      </div>
      <SectionDialog
        open={isCreateOpen || editSection !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditSection(null);
          }
        }}
        section={editSection}
        dictionary={dictionary}
      />
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="floor_section"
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

export type { SectionsListProps };
export { SectionsList };
