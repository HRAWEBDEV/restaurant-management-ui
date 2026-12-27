import type { LucideIcon } from "lucide-react";
import {
  ArmchairIcon,
  CircleAlertIcon,
  DoorOpenIcon,
  MergeIcon,
  ReceiptTextIcon,
  SparklesIcon,
  SplitIcon,
} from "lucide-react";

import type { WorkspacePermission } from "@/app/[lang]/(panel)/workspaces/services/permission-service";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

import type { TableState } from "./table-states";

/** The operations the sidebar's info panel can offer for a table. */
type TableActionId =
  | "seat"
  | "walkOut"
  | "requestBill"
  | "markDirty"
  | "clean"
  | "merge"
  | "split";

type TableAction = {
  id: TableActionId;
  icon: LucideIcon;
  /** The workspace permission that will gate the operation. */
  permission: WorkspacePermission;
};

/**
 * The engine's table state machine, expressed as the actions each state
 * legally allows: only the free→seated entry goes through `seatTable`,
 * forward transitions ride the state machine, and merging only applies
 * to free tables. Splitting is not a per-state action — it belongs to
 * whichever table the merged children point at, and `getTableActions`
 * adds it for those parents.
 */
const TABLE_STATE_ACTIONS: Record<TableState, TableAction[]> = {
  free: [
    { id: "seat", icon: ArmchairIcon, permission: "floor:table:update" },
    { id: "merge", icon: MergeIcon, permission: "floor:table:merge" },
  ],
  seated: [
    { id: "walkOut", icon: DoorOpenIcon, permission: "floor:table:update" },
  ],
  ordered: [
    {
      id: "requestBill",
      icon: ReceiptTextIcon,
      permission: "floor:table:update",
    },
  ],
  bill_requested: [
    { id: "markDirty", icon: CircleAlertIcon, permission: "floor:table:update" },
  ],
  dirty: [{ id: "clean", icon: SparklesIcon, permission: "floor:table:update" }],
};

const SPLIT_ACTION: TableAction = {
  id: "split",
  icon: SplitIcon,
  permission: "floor:table:split",
};

/**
 * The actions a table offers right now: the ones its state allows plus
 * `split` when other tables are merged into it. The panel renders each
 * action's button disabled with a tooltip until the operational
 * (seating / states / merging) endpoints are wired.
 */
function getTableActions(table: FloorTable, tables: FloorTable[]): TableAction[] {
  const actions = [...TABLE_STATE_ACTIONS[table.state]];
  const isMergeParent = tables.some((child) => child.mergedIntoId === table.id);

  if (isMergeParent) actions.push(SPLIT_ACTION);

  return actions;
}

export { getTableActions };
export type { TableAction, TableActionId };
