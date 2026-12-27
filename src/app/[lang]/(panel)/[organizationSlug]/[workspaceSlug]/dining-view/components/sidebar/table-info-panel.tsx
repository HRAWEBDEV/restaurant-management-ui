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
 * Party size and elapsed time are placeholder dashes until the
 * operational endpoints (`getFloorGrid`, `seatTable`, …) are wired; the
 * action buttons render disabled for the same reason — the tooltips
 * explain what is missing, per action, including the permission case.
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
          <DisabledAction key={action.id} action={action} />
        ))}
        <p className="mt-1 text-xs text-muted-foreground">
          {dictionary.tableInfo.opsHint}
        </p>
      </div>
    </div>
  );
}

/**
 * Every operational action is disabled until its endpoint is wired; a
 * disabled button ignores pointer events, so the tooltip trigger wraps
 * the button in a span to stay hoverable. The tooltip distinguishes the
 * permission case from the not-yet-wired one.
 */
function DisabledAction({ action }: { action: TableAction }) {
  const { dictionary } = useDiningViewContext();
  const { canWorkspace } = usePermissions();
  const Icon = action.icon;
  const label = dictionary.tableInfo.actionsList[action.id];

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
        {canWorkspace(action.permission)
          ? dictionary.tableInfo.opsHint
          : dictionary.tableInfo.noPermission}
      </TooltipContent>
    </Tooltip>
  );
}

function MultiSelectPanel({ tables }: { tables: FloorTable[] }) {
  const { dictionary } = useDiningViewContext();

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

      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex w-full" />}>
          <Button
            variant="outline"
            size="sm"
            disabled
            className="w-full justify-start"
            aria-label={dictionary.tableInfo.multiSelect.merge}
          >
            <MergeIcon className="size-4" />
            {dictionary.tableInfo.multiSelect.merge}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {dictionary.tableInfo.opsHint}
        </TooltipContent>
      </Tooltip>

      <p className="text-xs text-muted-foreground">
        {dictionary.tableInfo.opsHint}
      </p>
    </div>
  );
}

export { TableInfoPanel as default };
