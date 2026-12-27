import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import { DirectionProvider } from "@/components/ui/direction";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";

import diningViewFa from "@/internalization/dictionaries/dining-view/fa.json";

vi.mock("../../../../floor/services/floor-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../../../floor/services/floor-service")
    >();

  return {
    ...actual,
    getTables: vi.fn(),
    getSections: vi.fn(),
    updateTable: vi.fn(),
  };
});

import {
  getSections,
  getTables,
  updateTable,
} from "../../../../floor/services/floor-service";
import type { GetTablesResponse } from "../../../../floor/services/floor-service";
import type { FloorTable } from "../../../../floor/schemas/floor-table-schema";
import DiningViewProvider from "../DiningViewProvider";

const dictionary = diningViewFa;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const sectionId = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

function buildTable(
  overrides: Partial<FloorTable> = {}
): FloorTable {
  return {
    id: "c2328dd0-1e6c-4f8e-9d43-2b3e6c4b7a10",
    workspaceId,
    sectionId,
    name: "میز ۱۰۱",
    seatCount: 4,
    state: "free",
    posX: null,
    posY: null,
    mergedIntoId: null,
    isActive: true,
    createdAt: "2026-01-03T00:00:00.000Z",
    updatedAt: "2026-01-03T00:00:00.000Z",
    ...overrides,
  };
}

const tablesResponse: GetTablesResponse = {
  tables: [
    buildTable({ name: "میز روی نقشه", posX: 2, posY: 3 }),
    buildTable({
      id: "d5a13c7e-8f42-4b7a-9c1d-6e0f2a4b8c31",
      name: "میز ردیف",
      posX: null,
      posY: null,
    }),
    buildTable({
      id: "e6b24d8f-9a53-4c8b-0d2e-7f1a3b5c9d42",
      name: "میز بدون بخش",
      sectionId: null,
      posX: null,
      posY: null,
    }),
    buildTable({
      id: "a7c31e5f-2b48-4d96-8e15-3c9f6a7d1b52",
      name: "میز نشسته",
      state: "seated",
      posX: 5,
      posY: 5,
    }),
    buildTable({ id: "archived", name: "بایگانی", isActive: false }),
  ],
};

const sectionsResponse = {
  sections: [
    {
      id: sectionId,
      workspaceId,
      name: "سالن اصلی",
      position: 0,
      isActive: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
};

function expectedCardLabel(table: FloorTable): string {
  return `${dictionary.canvas.select}: ${table.name}, ${dictionary.states[table.state]}`;
}

function renderDiningView({
  workspaceRole = "admin",
  data = tablesResponse,
}: {
  workspaceRole?: "admin" | "member";
  data?: GetTablesResponse;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  vi.mocked(getTables).mockResolvedValue(data);
  vi.mocked(getSections).mockResolvedValue(sectionsResponse);
  vi.mocked(updateTable).mockImplementation(async (tableId, body) => {
    const table = data.tables.find((row) => row.id === tableId);

    // The engine answers a PATCH with the updated row.
    return { table: table ? { ...table, ...body } : null };
  });

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  return render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <DiningViewProvider dictionary={dictionary} />
          </PermissionsContext.Provider>
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DiningViewProvider", () => {
  it("renders placed tables on the map and unplaced ones in the tray", async () => {
    renderDiningView();

    await waitFor(() => {
      expect(screen.getByText("میز روی نقشه")).toBeInTheDocument();
    });

    expect(screen.getByText("میز ردیف")).toBeInTheDocument();
    expect(screen.getByText("میز بدون بخش")).toBeInTheDocument();
    // Archived rows never appear anywhere on the page.
    expect(screen.queryByText("بایگانی")).not.toBeInTheDocument();

    // The scroll wrapper itself must be ltr: in an RTL scroll container
    // scrollLeft anchors to the right edge, which breaks the viewport-center
    // placement math in the fa locale.
    const mapSurface = screen.getByRole("application", {
      name: dictionary.canvas.label,
    });

    expect(mapSurface.parentElement).toHaveAttribute("dir", "ltr");
  });

  it("places a tray table with its position, assigning unassigned ones to the section", async () => {
    renderDiningView();

    const trayButton = await screen.findByRole("button", {
      name: `${dictionary.tray.place} میز بدون بخش`,
    });
    fireEvent.click(trayButton);

    // In jsdom the canvas viewport measures 0×0, so the centered position
    // clamps to the first cell.
    await waitFor(() => {
      expect(updateTable).toHaveBeenCalledWith(
        "e6b24d8f-9a53-4c8b-0d2e-7f1a3b5c9d42",
        { posX: 0, posY: 0, sectionId }
      );
    });
  });

  it("selects a table right after placing it so the new card is detectable", async () => {
    renderDiningView();

    fireEvent.click(
      await screen.findByRole("button", {
        name: `${dictionary.tray.place} میز ردیف`,
      })
    );

    await waitFor(() => {
      expect(updateTable).toHaveBeenCalled();
    });

    const canvasCards = screen.getAllByRole("button", {
      name: expectedCardLabel(tablesResponse.tables[1]),
    });

    const hasSelectedCard = canvasCards.some(
      (card) =>
        card.closest("[data-is-selected]")?.getAttribute("data-is-selected") ===
        "true"
    );

    expect(hasSelectedCard).toBe(true);
    expect(
      screen.getByRole("button", { name: dictionary.tools.removeSelected })
    ).toBeInTheDocument();
  });

  it("keeps a section table's section when placing it", async () => {
    renderDiningView();

    const trayButton = await screen.findByRole("button", {
      name: `${dictionary.tray.place} میز ردیف`,
    });
    fireEvent.click(trayButton);

    await waitFor(() => {
      expect(updateTable).toHaveBeenCalledWith(
        "d5a13c7e-8f42-4b7a-9c1d-6e0f2a4b8c31",
        { posX: 0, posY: 0 }
      );
    });
  });

  it("removes a selected canvas table by nulling its position", async () => {
    renderDiningView();

    fireEvent.click(await screen.findByText("میز روی نقشه"));

    fireEvent.click(
      screen.getByRole("button", { name: dictionary.tools.removeSelected })
    );

    await waitFor(() => {
      expect(updateTable).toHaveBeenCalledWith(
        "c2328dd0-1e6c-4f8e-9d43-2b3e6c4b7a10",
        { posX: null, posY: null }
      );
    });
  });

  it("renders each card with its state surface color and state badge", async () => {
    renderDiningView();

    const seatedCard = await screen.findByRole("button", {
      name: expectedCardLabel({
        ...buildTable(),
        name: "میز نشسته",
        state: "seated",
      }),
    });

    expect(seatedCard.className).toContain("bg-table-state-seated");
    expect(seatedCard.className).not.toContain("bg-table-state-free");
  });

  it("disables arrangement for callers without floor:table:update", async () => {
    renderDiningView({ workspaceRole: "member" });

    const trayButton = await screen.findByRole("button", {
      name: `${dictionary.tray.place} میز ردیف`,
    });

    expect(trayButton).toBeDisabled();

    // Selecting stays possible for every role — the info panel is
    // read-only; only arranging is permission-gated.
    const canvasButton = screen.getByRole("button", {
      name: expectedCardLabel({
        ...buildTable(),
        name: "میز روی نقشه",
      }),
    });

    expect(canvasButton).toBeEnabled();
  });
});
