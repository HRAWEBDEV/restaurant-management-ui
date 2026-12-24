"use client";

import * as React from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import {
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { ColumnPinningPosition } from "@tanstack/react-table";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  Columns2Icon,
  EllipsisVerticalIcon,
  ImageIcon,
  Loader2Icon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  PlusIcon,
  RefreshCwIcon,
  Settings2Icon,
} from "lucide-react";
import { IoIosSearch } from "react-icons/io";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { useLocale } from "@/internalization/locale-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { useDateFns } from "@/hooks/use-date-fns";
import { formatMinorUnits } from "@/lib/format-money";
import { getStaticAssetUrl } from "@/lib/static-url";
import { cn } from "@/lib/utils";
import { LinearLoading } from "@/components/linear-loading";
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
  DropdownMenuCheckboxItem,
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

import type { MenuItem } from "../schemas/catalog-item-schema";
import {
  CATALOG_CATEGORIES_PATH,
  getCategories,
} from "../services/catalog-category-service";
import {
  CATALOG_ITEMS_PATH,
  archiveMenuItem,
  getArchiveMenuItemErrorStatus,
  getMenuItems,
  getMenuItemsErrorStatus,
  getUpdateMenuItemErrorStatus,
  updateMenuItem,
} from "../services/catalog-item-service";
import type {
  ArchiveMenuItemErrorStatus,
  UpdateMenuItemErrorStatus,
} from "../services/catalog-item-service";
import { ItemDialog } from "./ItemDialog";

type ItemsListProps = {
  dictionary: MenuDictionary["items"];
  /**
   * Debounce applied to the server-side search filter. Defaults to
   * `SEARCH_DEBOUNCE_MS`; tests pass `0` to flush on the next tick.
   */
  searchDebounceMs?: number;
} & React.ComponentProps<"div">;

type StatusFilterValue = "all" | "active" | "archived";
type CategoryFilterValue = "all" | string;

const STATUS_FILTER_VALUES: StatusFilterValue[] = ["all", "active", "archived"];

const PAGE_SIZE = 50;

const SEARCH_DEBOUNCE_MS = 300;

const LOADING_ROW_COUNT = 5;

const COLUMN_COUNT = 7;

/** Fixed widths for the two columns that are not resizable. */
const IMAGE_COLUMN_WIDTH = 64;
const ACTIONS_COLUMN_WIDTH = 96;

/** Arrow-key resize step on a focused resize handle. */
const RESIZE_KEYBOARD_STEP_PX = 24;

const CENTERED_COLUMN_IDS = new Set(["image", "actions"]);

/**
 * Per-render state handed to cell renderers through `table.options.meta`,
 * so the column model itself can stay a static module-level constant.
 */
type ItemsTableMeta = {
  list: MenuDictionary["items"]["list"];
  categoryNames: Map<string, string>;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (item: MenuItem) => void;
  onManage: (item: MenuItem) => void;
  onArchive: (item: MenuItem) => void;
  onRestore: (item: MenuItem) => void;
};

const features = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  // Registered for the pin-ordered `row.getVisibleCells()`.
  columnVisibilityFeature,
  tableMeta: {} as ItemsTableMeta,
});
const helper = createColumnHelper<typeof features, MenuItem>();

const EMPTY_ITEMS: MenuItem[] = [];

/**
 * Column model driving widths, the resize interaction and pinning order.
 * Image and actions keep their fixed widths; image is not pinnable and
 * actions is always pinned to the end region. Cells resolve per-render
 * state (dictionary, permissions, callbacks) through the table meta.
 */
const tableColumns = helper.columns([
  helper.display({
    id: "image",
    enableResizing: false,
    enablePinning: false,
    size: IMAGE_COLUMN_WIDTH,
    cell: ({ row, table }) => (
      <ItemImageCell item={row.original} list={table.options.meta!.list} />
    ),
  }),
  helper.display({
    id: "name",
    size: 220,
    minSize: 120,
    cell: ({ row }) => <ItemNameCell item={row.original} />,
  }),
  helper.display({
    id: "category",
    size: 160,
    minSize: 96,
    cell: ({ row, table }) => {
      const { categoryNames, list } = table.options.meta!;

      return (
        <ItemCategoryCell
          categoryName={
            row.original.categoryId !== null
              ? (categoryNames.get(row.original.categoryId) ?? null)
              : null
          }
          noCategoryLabel={list.noCategory}
        />
      );
    },
  }),
  helper.display({
    id: "price",
    size: 140,
    minSize: 96,
    cell: ({ row }) => <ItemPriceCell item={row.original} />,
  }),
  helper.display({
    id: "status",
    size: 140,
    minSize: 112,
    cell: ({ row, table }) => (
      <ItemStatusCell item={row.original} list={table.options.meta!.list} />
    ),
  }),
  helper.display({
    id: "createdAt",
    size: 160,
    minSize: 120,
    cell: ({ row }) => <ItemCreatedAtCell item={row.original} />,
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
        <ItemActionsCell
          item={row.original}
          list={meta.list}
          canUpdate={meta.canUpdate}
          canDelete={meta.canDelete}
          onEdit={meta.onEdit}
          onManage={meta.onManage}
          onArchive={meta.onArchive}
          onRestore={meta.onRestore}
        />
      );
    },
  }),
]);

/** Replaces `{key}` placeholders in a dictionary template. */
function formatTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, value),
    template,
  );
}

function getStatusFilterLabel(
  value: StatusFilterValue,
  list: MenuDictionary["items"]["list"],
): string {
  if (value === "all") return list.statusFilter.all;

  return list.status[value];
}

/**
 * Drag handle on the inline-end edge of a resizable column head. Pointer
 * interactions go through TanStack's `getResizeHandler` (which handles the
 * document-level move listeners and the RTL delta itself); the arrow keys
 * step the size through `setColumnSizing` so the column is also
 * keyboard-operable. Double-click restores the configured default width.
 */
function ColumnResizeHandle({
  label,
  direction,
  width,
  minWidth,
  isResizing,
  onStartResize,
  onResizeByStep,
  onReset,
}: {
  label: string;
  direction: "ltr" | "rtl";
  width: number;
  minWidth: number;
  isResizing: boolean;
  onStartResize: (event: unknown) => void;
  onResizeByStep: (step: number) => void;
  onReset: () => void;
}) {
  // The handle sits at the inline-end edge, which is the left border in
  // RTL, so the widening arrow flips with the layout direction.
  const widenKey = direction === "rtl" ? "ArrowLeft" : "ArrowRight";
  const shrinkKey = direction === "rtl" ? "ArrowRight" : "ArrowLeft";

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={minWidth}
      aria-valuenow={Math.round(width)}
      tabIndex={0}
      onMouseDown={onStartResize}
      onTouchStart={onStartResize}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        if (event.key === widenKey) {
          event.preventDefault();
          onResizeByStep(RESIZE_KEYBOARD_STEP_PX);

          return;
        }

        if (event.key === shrinkKey) {
          event.preventDefault();
          onResizeByStep(-RESIZE_KEYBOARD_STEP_PX);
        }
      }}
      className={cn(
        "absolute inset-y-0 end-0 z-10 w-2.5 cursor-col-resize touch-none select-none rounded-e-sm outline-none",
        "hover:bg-ring/20 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        isResizing && "bg-ring/30",
      )}
    />
  );
}

/**
 * Pin control in a pinnable column head: a tooltip-wrapped menu trigger with
 * pin-to-start / pin-to-end / unpin actions (unpin is offered only while the
 * column is pinned). Positions are TanStack's logical start/end regions, so
 * they follow the layout direction automatically.
 */
function ColumnPinMenu({
  label,
  menuAlign,
  isPinned,
  onPin,
  pinToStartLabel,
  pinToEndLabel,
  unpinLabel,
}: {
  label: string;
  menuAlign: "start" | "end";
  isPinned: ColumnPinningPosition;
  onPin: (position: ColumnPinningPosition) => void;
  pinToStartLabel: string;
  pinToEndLabel: string;
  unpinLabel: string;
}) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon-sm" aria-label={label} />
              }
            />
          }
        >
          <PinIcon />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align={menuAlign} className="w-40">
        {isPinned !== "start" ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onPin("start")}
          >
            <PinIcon />
            {pinToStartLabel}
          </DropdownMenuItem>
        ) : null}
        {isPinned !== "end" ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onPin("end")}
          >
            <PinIcon />
            {pinToEndLabel}
          </DropdownMenuItem>
        ) : null}
        {isPinned ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onPin(false)}>
            <PinOffIcon />
            {unpinLabel}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Column visibility control in the table card header: a menu of checkbox
 * items, one per hideable column. The fixed columns (image, actions) are
 * not offered. Presentational — ItemsList resolves visibility against the
 * table instance.
 */
const COLUMN_MANAGER_IDS = ["name", "category", "price", "status", "createdAt"];

type ColumnsManagerColumn = {
  id: string;
  label: string;
  isVisible: boolean;
  onToggle: (visible: boolean) => void;
};

function ColumnsManager({
  label,
  columns,
  menuAlign,
}: {
  label: string;
  columns: ColumnsManagerColumn[];
  menuAlign: "start" | "end";
}) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon-sm" aria-label={label} />
              }
            />
          }
        >
          <Columns2Icon />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align={menuAlign} className="w-40">
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            className="min-h-9"
            // Toggling several columns in a row must not close the menu.
            closeOnClick={false}
            checked={column.isVisible}
            onCheckedChange={(checked) => column.onToggle(checked)}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ItemImageCell({
  item,
  list,
}: {
  item: MenuItem;
  list: MenuDictionary["items"]["list"];
}) {
  return item.image ? (
    // eslint-disable-next-line @next/next/no-img-element -- dynamic engine-served asset, no remotePatterns entry per image
    <img
      src={getStaticAssetUrl(item.image)}
      alt=""
      className="inline-flex size-10 rounded-md border object-cover"
    />
  ) : (
    <span
      aria-label={list.noImage}
      className="inline-flex size-10 items-center justify-center rounded-md border text-muted-foreground"
    >
      <ImageIcon className="size-4" />
    </span>
  );
}

function ItemNameCell({ item }: { item: MenuItem }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span
        className={cn(
          "truncate font-medium",
          !item.isActive && "text-muted-foreground",
        )}
      >
        {item.name}
      </span>
      {item.description ? (
        <span className="truncate text-xs text-muted-foreground">
          {item.description}
        </span>
      ) : null}
    </div>
  );
}

function ItemCategoryCell({
  categoryName,
  noCategoryLabel,
}: {
  categoryName: string | null;
  noCategoryLabel: string;
}) {
  return (
    <span className="block truncate text-muted-foreground">
      {categoryName ?? noCategoryLabel}
    </span>
  );
}

function ItemPriceCell({ item }: { item: MenuItem }) {
  const { tag: localeTag } = useLocale();
  const { activeWorkspace } = useActiveWorkspace();
  const currency = activeWorkspace?.currency ?? "";
  const minorUnits = activeWorkspace?.minorUnits ?? 2;

  return (
    <span className="block truncate tabular-nums">
      {formatMinorUnits(item.basePrice, currency, minorUnits, localeTag)}
    </span>
  );
}

function ItemStatusCell({
  item,
  list,
}: {
  item: MenuItem;
  list: MenuDictionary["items"]["list"];
}) {
  return (
    <div className="flex items-center justify-center gap-1.5 overflow-hidden">
      <Badge variant={item.isActive ? "secondary" : "outline"}>
        {list.status[item.isActive ? "active" : "archived"]}
      </Badge>
      {item.isSoldOut ? (
        <Badge variant="destructive">{list.status.soldOut}</Badge>
      ) : null}
    </div>
  );
}

function ItemCreatedAtCell({ item }: { item: MenuItem }) {
  const dateFns = useDateFns();

  return (
    <span className="block truncate text-muted-foreground tabular-nums">
      {dateFns.format(dateFns.parseISO(item.createdAt), "d MMMM yyyy", {
        locale: dateFns.locale,
      })}
    </span>
  );
}

function ItemActionsCell({
  item,
  list,
  canUpdate,
  canDelete,
  onEdit,
  onManage,
  onArchive,
  onRestore,
}: {
  item: MenuItem;
  list: MenuDictionary["items"]["list"];
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (item: MenuItem) => void;
  onManage: (item: MenuItem) => void;
  onArchive: (item: MenuItem) => void;
  onRestore: (item: MenuItem) => void;
}) {
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  if (!canUpdate && !canDelete) return null;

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
          <DropdownMenuItem className="min-h-9" onClick={() => onEdit(item)}>
            <PencilIcon />
            {list.rowMenu.edit}
          </DropdownMenuItem>
        ) : null}
        {canUpdate ? (
          <DropdownMenuItem className="min-h-9" onClick={() => onManage(item)}>
            <Settings2Icon />
            {list.rowMenu.manage}
          </DropdownMenuItem>
        ) : null}
        {item.isActive && canDelete ? (
          <DropdownMenuItem
            className="min-h-9"
            variant="destructive"
            onClick={() => onArchive(item)}
          >
            <ArchiveIcon />
            {list.rowMenu.archive}
          </DropdownMenuItem>
        ) : null}
        {!item.isActive && canUpdate ? (
          <DropdownMenuItem
            className="min-h-9"
            onClick={() => onRestore(item)}
          >
            <ArchiveRestoreIcon />
            {list.rowMenu.restore}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ItemsList({
  dictionary,
  searchDebounceMs,
  className,
  ...props
}: ItemsListProps) {
  const list = dictionary.list;
  const searchDebounce = searchDebounceMs ?? SEARCH_DEBOUNCE_MS;
  const direction = useDirection();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const { activeWorkspace } = useActiveWorkspace();
  const currency = activeWorkspace?.currency ?? "";
  const minorUnits = activeWorkspace?.minorUnits ?? 2;

  const [searchInput, setSearchInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [categoryFilter, setCategoryFilter] =
    React.useState<CategoryFilterValue>("all");
  const [statusFilter, setStatusFilter] =
    React.useState<StatusFilterValue>("all");
  const [offset, setOffset] = React.useState(0);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  // Targets are kept as ids and resolved against the fresh query data, so an
  // open dialog always edits the current server state (e.g. after an image
  // upload replaces the row).
  const [editItemId, setEditItemId] = React.useState<string | null>(null);
  const [archiveItemId, setArchiveItemId] = React.useState<string | null>(null);

  // The search is a server filter (`q`), so the typed value is debounced
  // into the applied query — every keystroke must not become a request.
  // Applying a value (and every filter change below) restarts pagination.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setOffset(0);
    }, searchDebounce);

    return () => window.clearTimeout(timer);
  }, [searchInput, searchDebounce]);

  const activeParam: "true" | "false" | undefined =
    statusFilter === "all"
      ? undefined
      : statusFilter === "active"
        ? "true"
        : "false";

  const itemsQuery = React.useMemo(
    () => ({
      categoryId: categoryFilter === "all" ? undefined : categoryFilter,
      active: activeParam,
      q: searchQuery || undefined,
      limit: PAGE_SIZE,
      offset,
    }),
    [categoryFilter, activeParam, searchQuery, offset],
  );

  const {
    data,
    isPending,
    isError,
    error,
    isFetching,
    refetch: refetchItems,
  } = useQuery({
    queryKey: [CATALOG_ITEMS_PATH, itemsQuery],
    queryFn: () => getMenuItems(itemsQuery),
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({
    queryKey: [CATALOG_CATEGORIES_PATH],
    queryFn: getCategories,
  });

  const categories = categoriesQuery.data?.categories ?? null;
  const items = data?.items ?? null;
  const total = data?.total ?? 0;

  const headerLabels: Record<string, string> = {
    image: list.noImage,
    ...list.columns,
  };

  const menuAlign = direction === "rtl" ? "start" : "end";

  const canCreate = canWorkspace("catalog:item:create");
  const canUpdate = canWorkspace("catalog:item:update");
  const canDelete = canWorkspace("catalog:item:delete");

  const firstErrorStatus = isError ? getMenuItemsErrorStatus(error) : null;

  const editItem = React.useMemo(
    () => items?.find((item) => item.id === editItemId) ?? null,
    [items, editItemId],
  );
  const archiveItem = React.useMemo(
    () => items?.find((item) => item.id === archiveItemId) ?? null,
    [items, archiveItemId],
  );

  const categoryNames = React.useMemo(() => {
    const names = new Map<string, string>();

    categories?.forEach((category) => names.set(category.id, category.name));

    return names;
  }, [categories]);

  const restoreMutation = useMutation({
    mutationFn: (itemId: string) => updateMenuItem(itemId, { isActive: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CATALOG_ITEMS_PATH] });
      toast.success(dictionary.toasts.restored);
    },
    onError: (restoreError) => {
      const status: UpdateMenuItemErrorStatus | null =
        getUpdateMenuItemErrorStatus(restoreError);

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

  const archiveMutation = useMutation({
    mutationFn: (itemId: string) => archiveMenuItem(itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CATALOG_ITEMS_PATH] });
      toast.success(dictionary.toasts.archived);
      setArchiveItemId(null);
    },
    onError: (archiveError) => {
      const status: ArchiveMenuItemErrorStatus | null =
        getArchiveMenuItemErrorStatus(archiveError);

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

  const table = useTable({
    features,
    columns: tableColumns,
    data: items ?? EMPTY_ITEMS,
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
      categoryNames,
      canUpdate,
      canDelete,
      onEdit: (target) => setEditItemId(target.id),
      onManage: (target) => {
        // The list is rendered under /[lang]/[org]/[ws]/menu/items; append
        // the item id for the editor page.
        router.push(`${pathname}/${target.id}`);
      },
      onArchive: (target) => setArchiveItemId(target.id),
      onRestore: (target) => restoreMutation.mutate(target.id),
    },
  });

  const isFilterActive =
    categoryFilter !== "all" || statusFilter !== "all" || searchQuery !== "";

  const categoryFilterOptions = React.useMemo(
    () => [
      { value: "all", label: list.categoryFilter.all },
      ...(categories ?? []).map((category) => ({
        value: category.id,
        label: category.name,
      })),
    ],
    [categories, list],
  );

  const statusFilterOptions = React.useMemo(
    () =>
      STATUS_FILTER_VALUES.map((value) => ({
        value,
        label: getStatusFilterLabel(value, list),
      })),
    [list],
  );

  const categoryFilterItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(categoryFilterOptions, {
        getValue: (option) => option.value,
        getLabel: (option) => option.label,
      }),
    [categoryFilterOptions],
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
  const isNextDisabled = offset + (items?.length ?? 0) >= total;
  const showingText =
    items && items.length > 0
      ? formatTemplate(list.pagination.showing, {
          from: String(offset + 1),
          to: String(offset + items.length),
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
        <div className="flex w-full gap-2 lg:w-auto">
          <Combobox
            items={categoryFilterItems}
            value={categoryFilter}
            onValueChange={(value) => {
              setCategoryFilter((value ?? "all") as CategoryFilterValue);
              setOffset(0);
            }}
          >
            <ComboboxInput
              className="min-w-0 flex-1 lg:w-48 lg:flex-none"
              disabled={isPending}
              placeholder={list.categoryFilter.label}
              aria-label={list.categoryFilter.label}
              showClear
            />
            <ComboboxContent>
              <ComboboxList>
                {categoryFilterOptions.map((option) => (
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
          <div className="ms-auto flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={list.reload}
                    disabled={isFetching}
                    onClick={() => refetchItems()}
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
                onToggle: (visible) => table.getColumn(id)?.toggleVisibility(visible),
              }))}
            />
          </div>
        </div>
        {isFetching ? <LinearLoading label={dictionary.loading} /> : null}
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
                          column.getCanPin()
                            ? "justify-between"
                            : "justify-center",
                        )}
                      >
                        <span
                          className={
                            column.id === "image" ? "sr-only" : undefined
                          }
                        >
                          {headerLabels[column.id]}
                        </span>
                        {column.getCanPin() ? (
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
                  <TableCell colSpan={COLUMN_COUNT}>
                    <div className="h-4 w-1/2 rounded-sm bg-muted" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {firstErrorStatus === 401 || firstErrorStatus === 403
                      ? dictionary.toasts.errors.forbidden
                      : dictionary.toasts.errors.generic}
                  </span>
                </TableCell>
              </TableRow>
            ) : items !== null && items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} className="h-24 text-center">
                  <span className="text-sm text-muted-foreground">
                    {isFilterActive ? list.emptyFiltered : list.empty}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="divide-x bg-background">
                  {row.getVisibleCells().map((cell) => {
                    const pinned = cell.column.getIsPinned();

                    return (
                      <TableCell
                        key={cell.id}
                        className={cn(
                          // Solid, row-inherited background so the sticky
                          // pinned cells mask content scrolling beneath.
                          "bg-inherit",
                          CENTERED_COLUMN_IDS.has(cell.column.id) &&
                            "text-center",
                          pinned && "sticky",
                        )}
                        style={
                          pinned === "start"
                            ? {
                                insetInlineStart: cell.column.getStart(
                                  "start",
                                ),
                              }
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
              ))
            )}
          </TableBody>
        </Table>
        {items !== null && items.length > 0 ? (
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
      <ItemDialog
        open={isCreateOpen || editItem !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditItemId(null);
          }
        }}
        item={editItem}
        dictionary={dictionary}
        workspaceCurrency={currency}
        workspaceMinorUnits={minorUnits}
      />
      <AlertDialog
        open={archiveItem !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveItemId(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="text-destructive">
              <ArchiveIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>
              {dictionary.archiveDialog.title}
            </AlertDialogTitle>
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
                archiveItem && archiveMutation.mutate(archiveItem.id)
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

export type { ItemsListProps };
export { ItemsList };
