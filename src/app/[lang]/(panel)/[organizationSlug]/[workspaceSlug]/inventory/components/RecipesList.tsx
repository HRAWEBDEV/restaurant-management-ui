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
import type {
  ReactTable,
  Row,
  RowSelectionState,
} from "@tanstack/react-table";
import {
  EllipsisVerticalIcon,
  HistoryIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useDateFns } from "@/hooks/use-date-fns";
import { useLocale } from "@/internalization/locale-context";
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

import type { InventoryRecipe } from "../schemas/inventory-recipe-schema";
import {
  INVENTORY_RECIPES_PATH,
  getRecipes,
  getRecipesErrorStatus,
} from "../services/inventory-recipe-service";
import { RecipeDialog } from "./RecipeDialog";
import { ColumnsManager } from "@/components/columns-manager";
import { ColumnPinMenu } from "@/components/column-pin-menu";
import { ColumnResizeHandle } from "@/components/column-resize-handle";

type RecipesListProps = {
  dictionary: InventoryDictionary["recipes"];
} & React.ComponentProps<"div">;

const LOADING_ROW_COUNT = 5;

/** Columns that the columns manager can hide (actions stay). */
const COLUMN_MANAGER_IDS = [
  "menuItem",
  "version",
  "yieldQty",
  "updatedAt",
] as const;

/** Fixed width for the column that is not resizable. */
const ACTIONS_COLUMN_WIDTH = 64;

/** Columns whose head label and cells render centered content. */
const CENTERED_COLUMN_IDS = new Set(["actions", "version"]);

/** Fractional yields (0.5 dozen portions) stay readable. */
function formatQuantity(value: number, localeTag: string): string {
  return new Intl.NumberFormat(localeTag, {
    maximumFractionDigits: 4,
  }).format(value);
}

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type RecipesTableMeta = {
  list: InventoryDictionary["recipes"]["list"];
  localeTag: string;
  canRevise: boolean;
  canViewActivity: boolean;
  onRevise: (recipe: InventoryRecipe) => void;
  onHistory: (recipe: InventoryRecipe) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  rowSelectionFeature,
  tableMeta: {} as RecipesTableMeta,
});
const helper = createColumnHelper<typeof features, InventoryRecipe>();

/**
 * Column model driving widths, the resize interaction and pinning order.
 * The actions column keeps a fixed width, is not pinnable, and is always
 * pinned to the end region. Cells resolve per-render state (dictionary,
 * permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "menuItem",
    size: 260,
    minSize: 140,
    cell: ({ row, table }) => (
      <RecipeItemCell
        recipe={row.original}
        list={table.options.meta!.list}
      />
    ),
  }),
  helper.display({
    id: "version",
    size: 100,
    minSize: 80,
    cell: ({ row }) => <RecipeVersionCell recipe={row.original} />,
  }),
  helper.display({
    id: "yieldQty",
    size: 120,
    minSize: 90,
    cell: ({ row, table }) => (
      <RecipeYieldCell
        recipe={row.original}
        localeTag={table.options.meta!.localeTag}
      />
    ),
  }),
  helper.display({
    id: "updatedAt",
    size: 160,
    minSize: 120,
    cell: ({ row }) => <RecipeUpdatedAtCell recipe={row.original} />,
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
        <RecipeActionsCell
          recipe={row.original}
          list={meta.list}
          canRevise={meta.canRevise}
          canViewActivity={meta.canViewActivity}
          onRevise={meta.onRevise}
          onHistory={meta.onHistory}
        />
      );
    },
  }),
]);

function RecipeItemCell({
  recipe,
  list,
}: {
  recipe: InventoryRecipe;
  list: InventoryDictionary["recipes"]["list"];
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate font-medium">{recipe.menuItemName}</span>
      <span className="truncate text-xs text-muted-foreground">
        {/* The summary carries no variant name — the scope label states
            which kind of row this is, and the revise dialog resolves the
            variant itself. */}
        {recipe.variantId === null ? list.variantScopeAll : list.variantScopeSpecific}
      </span>
    </div>
  );
}

function RecipeVersionCell({ recipe }: { recipe: InventoryRecipe }) {
  return (
    <span className="tabular-nums">{recipe.version}</span>
  );
}

function RecipeYieldCell({
  recipe,
  localeTag,
}: {
  recipe: InventoryRecipe;
  localeTag: string;
}) {
  return (
    <span className="tabular-nums">
      {formatQuantity(recipe.yieldQty, localeTag)}
    </span>
  );
}

function RecipeUpdatedAtCell({ recipe }: { recipe: InventoryRecipe }) {
  const dateFns = useDateFns();

  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(recipe.updatedAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function RecipeActionsCell({
  recipe,
  list,
  canRevise,
  canViewActivity,
  onRevise,
  onHistory,
}: {
  recipe: InventoryRecipe;
  list: InventoryDictionary["recipes"]["list"];
  canRevise: boolean;
  canViewActivity: boolean;
  onRevise: (recipe: InventoryRecipe) => void;
  onHistory: (recipe: InventoryRecipe) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  if (!canRevise && !canViewActivity) return null;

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
        {canRevise ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onRevise(recipe)}>
            <PencilIcon />
            {list.rowMenu.revise}
          </DropdownMenuItem>
        ) : null}
        {canViewActivity ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onHistory(recipe)}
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
 * Row renderer: every cell goes through the TanStack cell model with
 * sticky pinned cells. Recipes have no manual ordering, so there is no
 * drag handle column.
 */
function RecipeRow({
  row,
  table,
}: {
  row: Row<typeof features, InventoryRecipe>;
  table: ReactTable<typeof features, InventoryRecipe>;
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

function RecipesList({ dictionary, className, ...props }: RecipesListProps) {
  const list = dictionary.list;
  const { canWorkspace } = usePermissions();
  const { tag: localeTag } = useLocale();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";
  const [searchInput, setSearchInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [reviseTarget, setReviseTarget] = React.useState<InventoryRecipe | null>(null);
  const [historyTarget, setHistoryTarget] = React.useState<InventoryRecipe | null>(null);
  // TanStack row selection, keyed by the stable row (recipe) id.
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch: refetchRecipes,
  } = useQuery({
    queryKey: [INVENTORY_RECIPES_PATH],
    queryFn: () => getRecipes(),
  });

  const recipes = data?.recipes ?? null;

  const canCreate = canWorkspace("inventory:recipe:create");
  const canRevise = canWorkspace("inventory:recipe:update");
  const canViewActivity = canWorkspace("activity:read");

  const firstErrorStatus = isError ? getRecipesErrorStatus(error) : null;

  const search = searchQuery.trim().toLowerCase();
  const isFilterActive = search !== "";

  const visibleRecipes = React.useMemo(() => {
    if (recipes === null) return [];

    if (!search) return recipes;

    return recipes.filter((recipe) =>
      recipe.menuItemName.toLowerCase().includes(search)
    );
  }, [recipes, search]);

  const headerLabels: Record<string, string> = {
    ...list.columns,
  };

  const table = useTable({
    features,
    columns: tableColumns,
    data: visibleRecipes,
    getRowId: (row) => row.id,
    // Click-to-select rows, owned as controlled state so selections survive
    // refetches (rows keyed by the stable `getRowId`).
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    // The actions column is always pinned to the end region.
    initialState: {
      columnPinning: { start: [], end: ["actions"] },
    },
    meta: {
      list,
      localeTag,
      canRevise,
      canViewActivity,
      onRevise: setReviseTarget,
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
        {recipes !== null ? (
          <Badge variant="secondary" className="tabular-nums">
            {recipes.length}
          </Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted-foreground">
          {list.currentVersionsOnly}
        </p>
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
                    onClick={() => refetchRecipes()}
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
            ) : visibleRecipes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <RecipeRow key={row.id} row={row} table={table} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <RecipeDialog
        open={isCreateOpen || reviseTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setReviseTarget(null);
          }
        }}
        recipe={reviseTarget}
        dictionary={dictionary}
      />
      {historyTarget ? (
        <ActivityDialog
          open={historyTarget !== null}
          onOpenChange={(open) => {
            if (!open) setHistoryTarget(null);
          }}
          entityType="recipe"
          entityId={historyTarget.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </div>
  );
}

export type { RecipesListProps };
export { RecipesList };
