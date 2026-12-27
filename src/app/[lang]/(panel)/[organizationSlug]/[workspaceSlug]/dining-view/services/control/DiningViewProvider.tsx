"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EraserIcon } from "lucide-react";
import { toast } from "sonner";

import { useIsMobile } from "@/hooks/use-mobile";
import type { Dictionary } from "@/internalization/dictionaries/dining-view/dictionary";
import { DEFAULT_FILTERS, type DiningFilters, filterTables } from "../../utils/filter-tables";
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
import {
  FLOOR_SECTIONS_PATH,
  FLOOR_TABLES_PATH,
  getSections,
  getTables,
  getUpdateTableErrorStatus,
  updateTable,
} from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/services/floor-service";
import type { GetTablesResponse } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/services/floor-service";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import type { UpdateTableBody } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";

import DiningViewWrapper from "../../components/dining-view-wrapper";
import {
  centerCellPosition,
  cellPositionAfterDrag,
  SIDEBAR_DOCK_PX,
} from "../../utils/canvas-coordinates";
import { getTableSizeCells } from "../../utils/table-size";
import { splitSectionTables } from "../../utils/tray-tables";
import { findFreePosition, type CellRect } from "../../utils/placement";
import {
  DiningViewContext,
  type DiningViewContextProps,
} from "./dining-view-context";

type DiningViewProviderProps = {
  dictionary: Dictionary;
};

type PositionMutationVariables = {
  tableId: string;
  body: UpdateTableBody;
};

/** Modifier keys whose presence means the user is operating a control, not editing text. */
const TEXT_TARGET_SELECTOR =
  "input, textarea, select, [contenteditable='true'], [contenteditable='']";

function DiningViewProvider({ dictionary }: DiningViewProviderProps) {
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();

  const [userSelectedSectionId, setUserSelectedSectionId] = useState<
    string | null
  >(null);
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const isMobile = useIsMobile();
  const [sidebarExplicit, setSidebarExplicit] = useState<boolean | null>(null);
  const [filters, setFilters] = useState<DiningFilters>(DEFAULT_FILTERS);
  // The user's explicit toggle wins; without one, the sidebar floats open
  // on desktop and starts closed on small screens (where it takes over
  // the viewport). Deriving avoids a setState-in-effect cascade.
  const isSidebarOpen = sidebarExplicit ?? !isMobile;
  const handleToggleSidebar = useCallback(() => {
    setSidebarExplicit(!isSidebarOpen);
  }, [isSidebarOpen]);

  // Docked = floating beside the map on a pointer-sized screen; the
  // mobile sheet overlays the map instead, so no padding applies.
  const isSidebarDocked = isSidebarOpen && !isMobile;

  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const {
    data: tablesData,
    isLoading: isLoadingTables,
    isError: isTablesError,
    refetch: refetchTables,
  } = useQuery({
    queryKey: [FLOOR_TABLES_PATH],
    queryFn: getTables,
  });

  const {
    data: sectionsData,
    isLoading: isLoadingSections,
    isError: isSectionsError,
    refetch: refetchSections,
  } = useQuery({
    queryKey: [FLOOR_SECTIONS_PATH],
    queryFn: getSections,
  });

  const tables = React.useMemo(
    () => (tablesData?.tables ?? []).filter((table) => table.isActive),
    [tablesData]
  );
  const sections = React.useMemo(
    () => (sectionsData?.sections ?? []).filter((section) => section.isActive),
    [sectionsData]
  );

  // The map opens on the workspace's first section; the user's explicit pick
  // wins afterwards (also across section list refetches, as long as it exists).
  const firstSectionId = sections[0]?.id ?? null;
  const selectedSectionId =
    userSelectedSectionId && sections.some((s) => s.id === userSelectedSectionId)
      ? userSelectedSectionId
      : firstSectionId;

  // The filters apply to both the map and the tray; clearing the map and
  // removing selected tables only ever touch the visible (filtered) set.
  const { canvasTables, trayTables } = React.useMemo(() => {
    const { canvasTables, trayTables } = splitSectionTables(
      tables,
      selectedSectionId ?? ""
    );

    return {
      canvasTables: filterTables(canvasTables, filters),
      trayTables: filterTables(trayTables, filters),
    };
  }, [tables, selectedSectionId, filters]);

  const canArrange = canWorkspace("floor:table:update");
  const isLoading = isLoadingTables || isLoadingSections;
  const isError = isTablesError || isSectionsError;

  /**
   * One optimistic mutation backs every arrangement change (place, move,
   * unassign). The tables cache is patched in place so the map reacts
   * instantly; a failure rolls back to the snapshot and surfaces a toast.
   * Successes apply the server row only when no newer write for the same
   * table has started since — otherwise a stale in-flight response would
   * clobber a newer drag's optimistic position.
   */
  const mutationSequence = useRef(new Map<string, number>());

  const positionMutation = useMutation({
    mutationFn: ({ tableId, body }: PositionMutationVariables) =>
      updateTable(tableId, body),
    onMutate: async ({ tableId, body }) => {
      await queryClient.cancelQueries({ queryKey: [FLOOR_TABLES_PATH] });

      const sequence = (mutationSequence.current.get(tableId) ?? 0) + 1;
      mutationSequence.current.set(tableId, sequence);

      const previous =
        queryClient.getQueryData<GetTablesResponse>([FLOOR_TABLES_PATH]);

      queryClient.setQueryData<GetTablesResponse>(
        [FLOOR_TABLES_PATH],
        (current) =>
          current
            ? {
                ...current,
                tables: current.tables.map((table) =>
                  table.id === tableId ? { ...table, ...body } : table
                ),
              }
            : current
      );

      return { previous, sequence };
    },
    onSuccess: (response, { tableId }, context) => {
      // The parsed server row is authoritative (e.g. updatedAt) — but only
      // while this write is still the table's newest one.
      const updatedTable = response.table;

      if (!updatedTable) return;

      if ((mutationSequence.current.get(tableId) ?? 0) !== context?.sequence) {
        return;
      }

      queryClient.setQueryData<GetTablesResponse>(
        [FLOOR_TABLES_PATH],
        (current) =>
          current
            ? {
                ...current,
                tables: current.tables.map((table) =>
                  table.id === updatedTable.id ? updatedTable : table
                ),
              }
            : current
      );
    },
    onError: (error, { tableId }, context) => {
      // A newer write for this table has started since this one — its
      // optimistic state is current, so neither roll back nor complain.
      const isStale =
        (mutationSequence.current.get(tableId) ?? 0) !== context?.sequence;

      if (context?.previous && !isStale) {
        queryClient.setQueryData([FLOOR_TABLES_PATH], context.previous);
      }

      if (isStale) return;

      const status = getUpdateTableErrorStatus(error);

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);
        queryClient.invalidateQueries({ queryKey: [FLOOR_TABLES_PATH] });

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  // `mutate` is stable across renders; depending on the mutation object
  // itself would re-create every callback (and re-bind the key listener).
  const { mutate: mutatePosition } = positionMutation;

  const handleToggleTableSelection = useCallback(
    ({
      tableId,
      range = false,
    }: {
      tableId: string | null;
      range?: boolean;
    }) => {
      if (!tableId) {
        setSelectedTableIds([]);

        return;
      }

      setSelectedTableIds((previous) => {
        if (!range) return [tableId];

        const isSelected = previous.some((id) => id === tableId);

        if (isSelected) return previous.filter((id) => id !== tableId);

        return [...previous, tableId];
      });
    },
    []
  );

  const handlePlaceTable = useCallback(
    (table: FloorTable) => {
      if (!canArrange || !selectedSectionId) return;

      const wrapper = canvasWrapperRef.current;

      if (!wrapper) return;

      const size = getTableSizeCells(table.seatCount);
      const center = centerCellPosition(
        {
          // The docked sidebar narrows the usable viewport; place within
          // the padded area so a centered table never lands behind it.
          width: wrapper.offsetWidth - (isSidebarDocked ? SIDEBAR_DOCK_PX : 0),
          height: wrapper.offsetHeight,
          scrollTop: wrapper.scrollTop,
          scrollLeft: wrapper.scrollLeft,
        },
        size
      );

      // Never stack on an already-placed table: the closest free cell to the
      // viewport center wins, so the new card is immediately detectable.
      const occupiedRects = canvasTables.map((canvasTable) => ({
        posX: canvasTable.posX ?? 0,
        posY: canvasTable.posY ?? 0,
        ...getTableSizeCells(canvasTable.seatCount),
      })) satisfies CellRect[];
      const position = findFreePosition(center, size, occupiedRects);

      // Placing an unassigned table onto a section's map assigns it there —
      // the tray is the only home for section-less tables.
      const body: UpdateTableBody =
        table.sectionId === selectedSectionId
          ? { posX: position.posX, posY: position.posY }
          : {
              posX: position.posX,
              posY: position.posY,
              sectionId: selectedSectionId,
            };

      mutatePosition({ tableId: table.id, body });

      // Select the placed table so its outline marks where it landed.
      setSelectedTableIds([table.id]);
    },
    [canArrange, selectedSectionId, isSidebarDocked, mutatePosition, canvasTables]
  );

  const handleDragEndTable = useCallback(
    (table: FloorTable, draggedDeltaPx: { x: number; y: number }) => {
      if (!canArrange) return;

      if (table.posX === null || table.posY === null) return;

      const size = getTableSizeCells(table.seatCount);
      const next = cellPositionAfterDrag(
        { posX: table.posX, posY: table.posY },
        draggedDeltaPx,
        size
      );

      if (next.posX === table.posX && next.posY === table.posY) return;

      mutatePosition({
        tableId: table.id,
        body: { posX: next.posX, posY: next.posY },
      });
    },
    [canArrange, mutatePosition]
  );

  const removeTables = useCallback(
    (ids: string[]) => {
      if (!canArrange) return;

      for (const id of ids) {
        mutatePosition({
          tableId: id,
          body: { posX: null, posY: null },
        });
      }

      setSelectedTableIds([]);
    },
    [canArrange, mutatePosition]
  );

  const handleRemoveSelectedTables = useCallback(() => {
    if (!selectedTableIds.length) return;

    removeTables(selectedTableIds);
    toast.success(dictionary.toasts.removed);
  }, [selectedTableIds, removeTables, dictionary]);

  const handleClearCanvas = useCallback(() => {
    setIsClearDialogOpen(false);

    if (!canvasTables.length) return;

    removeTables(canvasTables.map((table) => table.id));
    toast.success(dictionary.toasts.cleared);
  }, [canvasTables, removeTables, dictionary]);

  // The Delete key returns the selected tables to the tray (never archives
  // them — archiving lives on the floor tables page).
  useEffect(() => {
    if (!canArrange) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Delete" && event.key !== "Backspace") return;

      const target = event.target;

      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.matches(TEXT_TARGET_SELECTOR))
      ) {
        return;
      }

      event.preventDefault();
      handleRemoveSelectedTables();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canArrange, handleRemoveSelectedTables]);

  const handleReload = useCallback(() => {
    refetchTables();
    refetchSections();
  }, [refetchTables, refetchSections]);

  const handleFiltersChange = useCallback((patch: Partial<DiningFilters>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const contextValue: DiningViewContextProps = {
    dictionary,
    sections,
    tables,
    isLoading,
    isError,
    onReload: handleReload,
    selectedSectionId,
    onSelectSection: setUserSelectedSectionId,
    canvasTables,
    trayTables,
    selectedTableIds,
    onToggleTableSelection: handleToggleTableSelection,
    canArrange,
    isSidebarOpen,
    onToggleSidebar: handleToggleSidebar,
    isSidebarDocked,
    filters,
    onFiltersChange: handleFiltersChange,
    onResetFilters: handleResetFilters,
    onPlaceTable: handlePlaceTable,
    onDragEndTable: handleDragEndTable,
    onRemoveSelectedTables: handleRemoveSelectedTables,
    onClearCanvas: () => setIsClearDialogOpen(true),
    canvasWrapperRef,
    canvasRef,
  };

  return (
    <DiningViewContext.Provider value={contextValue}>
      <DiningViewWrapper />
      {/* Clear confirmation is rendered here so the provider owns its state,
          mirroring the old dining view's clear-grid AlertDialog. */}
      <ClearCanvasDialog
        dictionary={dictionary}
        open={isClearDialogOpen}
        onOpenChange={setIsClearDialogOpen}
        onConfirm={handleClearCanvas}
      />
    </DiningViewContext.Provider>
  );
}

function ClearCanvasDialog({
  dictionary,
  open,
  onOpenChange,
  onConfirm,
}: {
  dictionary: Dictionary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const clearDialog = dictionary.clearDialog;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogMedia className="text-destructive">
            <EraserIcon />
          </AlertDialogMedia>
          <AlertDialogTitle>{clearDialog.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {clearDialog.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant="outline">
            {clearDialog.cancel}
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            <EraserIcon />
            {clearDialog.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export type { DiningViewProviderProps };
export { DiningViewProvider as default };
