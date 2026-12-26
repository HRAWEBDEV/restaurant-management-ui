import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";

/**
 * Splits the workspace's active tables for one section's dining view:
 *
 * - the canvas holds the tables **of the selected section** that carry a
 *   position (`posX` / `posY` both set),
 * - the tray holds everything not on the map: the section's unplaced tables
 *   **plus unassigned ones** — placing a table onto a section's map assigns
 *   it to that section (the tray is the only home for `sectionId: null`).
 */
function splitSectionTables(
  tables: FloorTable[],
  sectionId: string
): { canvasTables: FloorTable[]; trayTables: FloorTable[] } {
  const activeTables = tables.filter((table) => table.isActive);

  const canvasTables = activeTables.filter(
    (table) =>
      table.sectionId === sectionId &&
      table.posX !== null &&
      table.posY !== null
  );

  const trayTables = activeTables.filter(
    (table) =>
      (table.sectionId === sectionId || table.sectionId === null) &&
      (table.posX === null || table.posY === null)
  );

  return { canvasTables, trayTables };
}

export { splitSectionTables };
