"use client";

import * as React from "react";
import { MergeIcon } from "lucide-react";

import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { formatTemplate } from "@/lib/format-template";

import { useDiningViewContext } from "../../services/control/dining-view-context";
import { getTableActions, type TableAction } from "../../utils/table-actions";
import { getTableStateEntry } from "../../utils/table-states";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

/**
 * The sidebar's table tab: the selected table's details (state, seats,
 * party size, elapsed time in state, section, merge status) and the
 * actions its state legally allows.
 *
 * Party size and elapsed time are placeholder dashes because the engine
 * does not expose them on the grid yet; the action buttons are live and
 * dispatch through the provider — seating and walking out open their
 * input dialogs, the rest reach the engine immediately.
 */
function TableInfoPanel() {
  const { tables, selectedTableIds } = useDiningViewContext();

  const selectedTables = React.useMemo(
    () => tables.filter((table) => selectedTableIds.includes(table.id)),
    [tables, selectedTableIds]
  );

  if (selectedTables.length === 0) return null;

  if (selectedTables.length > 1) {
    return <MultiSelectPanel tables={selectedTables} />;
  }

  return <SingleTablePanel table={selectedTables[0]} />;
}

function SingleTablePanel({ table }: { table: FloorTable }) {
  const { dictionary, tables, sections } = useDiningViewContext();

  const stateEntry = getTableStateEntry(table.state);
  const actions = getTableActions(table, tables);

  const section = sections.find((item) => item.id === table.sectionId);
  const mergedParent = table.mergedIntoId
    ? (tables.find((item) => item.id === table.mergedIntoId) ?? null)
    : null;

  const fields: Array<{ label: string; value: string }> = [
    {
      label: dictionary.tableInfo.seats,
      value: formatTemplate(dictionary.table.seats, {
        count: String(table.seatCount),
      }),
    },
    { label: dictionary.tableInfo.partySize, value: dictionary.tableInfo.placeholder },
    { label: dictionary.tableInfo.elapsed, value: dictionary.tableInfo.placeholder },
    {
      label: dictionary.tableInfo.section,
      value: section?.name ?? dictionary.table.unassigned,
    },
    {
      label: dictionary.tableInfo.merged,
      value: mergedParent
        ? formatTemplate(dictionary.tableInfo.mergedWith, {
            name: mergedParent.name,
          })
        : dictionary.tableInfo.placeholder,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-base font-semibold">
          {table.name}
        </h3>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border bg-background px-2 py-0.5 text-xs">
          <span
            aria-hidden
            className={cn("size-2 rounded-full", stateEntry.strongClass)}
          />
          {dictionary.states[table.state]}
        </span>
      </div>

      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1.5 text-sm">
        {fields.map((field) => (
          <React.Fragment key={field.label}>
            <dt className="text-muted-foreground">{field.label}</dt>
            <dd className="min-w-0 truncate">{field.value}</dd>
          </React.Fragment>
        ))}
      </dl>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{dictionary.tableInfo.actions}</span>
        {actions.map((action) => (
          <Action key={action.id} action={action} table={table} />
        ))}
      </div>
    </div>
  );
}

/**
 * A live operational action: enabled when the caller's permissions grant
 * it and no operation is in flight, dispatched through the provider.
 * Without the permission the button renders disabled under a tooltip.
 */
function Action({ action, table }: { action: TableAction; table: FloorTable }) {
  const { dictionary, isTableOpPending, onRunTableAction } =
    useDiningViewContext();
  const { canWorkspace } = usePermissions();
  const Icon = action.icon;
  const label = dictionary.tableInfo.actionsList[action.id];
  const hasPermission = canWorkspace(action.permission);

  if (!hasPermission) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex w-full" />}>
          <Button
            variant="outline"
            size="sm"
            disabled
            className="w-full justify-start"
            aria-label={label}
          >
            <Icon className="size-4" />
            {label}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {dictionary.tableInfo.noPermission}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isTableOpPending}
      className="w-full justify-start"
      aria-label={label}
      onClick={() => onRunTableAction(action.id, table)}
    >
      <Icon className="size-4" />
      {label}
    </Button>
  );
}

function MultiSelectPanel({ tables }: { tables: FloorTable[] }) {
  const { dictionary, isTableOpPending, onMergeSelectedTables } =
    useDiningViewContext();
  const { canWorkspace } = usePermissions();
  const hasPermission = canWorkspace("floor:table:merge");

  const mergeButton = (
    <Button
      variant="outline"
      size="sm"
      disabled={!hasPermission || isTableOpPending || tables.length < 2}
      className="w-full justify-start"
      aria-label={dictionary.tableInfo.multiSelect.merge}
      onClick={onMergeSelectedTables}
    >
      <MergeIcon className="size-4" />
      {dictionary.tableInfo.multiSelect.merge}
    </Button>
  );

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-base font-semibold">
        {formatTemplate(dictionary.tableInfo.multiSelect.title, {
          count: String(tables.length),
        })}
      </h3>

      <ul className="flex flex-col gap-1 text-sm">
        {tables.map((table) => (
          <li key={table.id} className="truncate">
            {table.name}
          </li>
        ))}
      </ul>

      {hasPermission ? (
        mergeButton
      ) : (
        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex w-full" />}>
            {mergeButton}
          </TooltipTrigger>
          <TooltipContent>
            {dictionary.tableInfo.noPermission}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

export { TableInfoPanel as default };
