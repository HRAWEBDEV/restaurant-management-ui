"use client";

import * as React from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisVerticalIcon,
  ImageIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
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

function ItemRow({
  item,
  categoryName,
  priceLabel,
  dictionary,
  canUpdate,
  canDelete,
  onEdit,
  onArchive,
  onRestore,
}: {
  item: MenuItem;
  categoryName: string | null;
  priceLabel: string;
  dictionary: MenuDictionary["items"];
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (item: MenuItem) => void;
  onArchive: (item: MenuItem) => void;
  onRestore: (item: MenuItem) => void;
}) {
  const list = dictionary.list;
  const dateFns = useDateFns();
  const direction = useDirection();
  const menuAlign = direction === "rtl" ? "start" : "end";

  return (
    <TableRow className="divide-x">
      <TableCell className="w-16 text-center">
        {item.image ? (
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
        )}
      </TableCell>
      <TableCell>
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
      </TableCell>
      <TableCell>
        <span className="text-muted-foreground">
          {categoryName ?? list.noCategory}
        </span>
      </TableCell>
      <TableCell>
        <span className="whitespace-nowrap tabular-nums">{priceLabel}</span>
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-center gap-1.5">
          <Badge variant={item.isActive ? "secondary" : "outline"}>
            {list.status[item.isActive ? "active" : "archived"]}
          </Badge>
          {item.isSoldOut ? (
            <Badge variant="destructive">{list.status.soldOut}</Badge>
          ) : null}
        </div>
      </TableCell>
      <TableCell>
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          {dateFns.format(dateFns.parseISO(item.createdAt), "d MMMM yyyy", {
            locale: dateFns.locale,
          })}
        </span>
      </TableCell>
      <TableCell className="text-center">
        {canUpdate || canDelete ? (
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
                  onClick={() => onEdit(item)}
                >
                  <PencilIcon />
                  {list.rowMenu.edit}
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
        ) : null}
      </TableCell>
    </TableRow>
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
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const { tag: localeTag } = useLocale();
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

  const { data, isPending, isError, error, isFetching } = useQuery({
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
        {canCreate ? (
          <Button
            size="sm"
            className="ms-auto"
            onClick={() => setIsCreateOpen(true)}
          >
            <PlusIcon />
            {dictionary.create}
          </Button>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{dictionary.subtitle}</p>
      <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto]">
        <InputGroup>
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
        <Combobox
          items={categoryFilterItems}
          value={categoryFilter}
          onValueChange={(value) => {
            setCategoryFilter((value ?? "all") as CategoryFilterValue);
            setOffset(0);
          }}
        >
          <ComboboxInput
            className="w-full lg:w-48"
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
            className="w-full lg:w-40"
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
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1">
        {isFetching ? <LinearLoading label={dictionary.loading} /> : null}
        <Table>
          <TableHeader className="sticky top-0 z-(--table-header-z-index)">
            <TableRow className="divide-x">
              <TableHead className="w-16 bg-table-header text-center">
                <span className="sr-only">{list.noImage}</span>
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {list.columns.name}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {list.columns.category}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {list.columns.price}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {list.columns.status}
              </TableHead>
              <TableHead className="bg-table-header text-start">
                {list.columns.createdAt}
              </TableHead>
              <TableHead className="w-24 bg-table-header text-center">
                {list.columns.actions}
              </TableHead>
            </TableRow>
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
              (items ?? []).map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  categoryName={
                    item.categoryId !== null
                      ? (categoryNames.get(item.categoryId) ?? null)
                      : null
                  }
                  priceLabel={formatMinorUnits(
                    item.basePrice,
                    currency,
                    minorUnits,
                    localeTag,
                  )}
                  dictionary={dictionary}
                  canUpdate={canUpdate}
                  canDelete={canDelete}
                  onEdit={(target) => setEditItemId(target.id)}
                  onArchive={(target) => setArchiveItemId(target.id)}
                  onRestore={(target) => restoreMutation.mutate(target.id)}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {items !== null && items.length > 0 ? (
        <div className="flex items-center justify-between">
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
          </div>
        </div>
      ) : null}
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
