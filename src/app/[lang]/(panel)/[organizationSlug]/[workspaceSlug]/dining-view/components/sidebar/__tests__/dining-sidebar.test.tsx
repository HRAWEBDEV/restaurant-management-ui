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

const mobileState = vi.hoisted(() => ({ isMobile: false }));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => mobileState.isMobile,
}));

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

import { getSections, getTables } from "../../../../floor/services/floor-service";
import type { GetTablesResponse } from "../../../../floor/services/floor-service";
import type { FloorTable } from "../../../../floor/schemas/floor-table-schema";
import DiningViewProvider from "../../../services/control/DiningViewProvider";

const dictionary = diningViewFa;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const sectionId = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

function buildTable(overrides: Partial<FloorTable> = {}): FloorTable {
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
      id: "a7c31e5f-2b48-4d96-8e15-3c9f6a7d1b52",
      name: "میز نشسته",
      state: "seated",
      posX: 5,
      posY: 5,
    }),
    buildTable({
      id: "d5a13c7e-8f42-4b7a-9c1d-6e0f2a4b8c31",
      name: "میز ردیف",
      posX: null,
      posY: null,
    }),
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

async function cardFor(table: FloorTable) {
  return screen.findByRole("button", {
    name: expectedCardLabel(table),
  });
}

afterEach(() => {
  cleanup();
  mobileState.isMobile = false;
  vi.clearAllMocks();
});

describe("dining sidebar", () => {
  it("opens on desktop by default with the help legend and a disabled table tab", async () => {
    renderDiningView();

    const tableTab = await screen.findByRole("tab", {
      name: dictionary.sidebar.tabs.table,
    });
    const helpTab = screen.getByRole("tab", {
      name: dictionary.sidebar.tabs.help,
    });

    // Base UI expresses the disabled state through aria-disabled, not the
    // native disabled attribute.
    expect(tableTab).toHaveAttribute("aria-disabled", "true");
    expect(helpTab).toBeEnabled();

    // Help is the active tab, so the legend is visible right away.
    expect(screen.getByText(dictionary.help.title)).toBeInTheDocument();
    for (const state of Object.values(dictionary.states)) {
      expect(screen.getByText(state)).toBeInTheDocument();
    }

    // Docked on desktop: the map keeps a scrollable strip as wide as the
    // sidebar at its end edge so tables can scroll out from behind it.
    const mapWrapper = screen.getByRole("application", {
      name: dictionary.canvas.label,
    }).parentElement;

    expect(mapWrapper).toHaveStyle({ paddingInlineEnd: "296px" });
  });

  it("toggles the sidebar from the floating pill", async () => {
    renderDiningView();

    fireEvent.click(
      await screen.findByRole("button", { name: dictionary.sidebar.close })
    );
    expect(
      screen.queryByRole("tab", { name: dictionary.sidebar.tabs.help })
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: dictionary.sidebar.open })
    );
    expect(
      screen.getByRole("tab", { name: dictionary.sidebar.tabs.help })
    ).toBeInTheDocument();
  });

  it("shows the selected table's details and state-legal actions", async () => {
    const placedTable = tablesResponse.tables[0];
    renderDiningView();

    fireEvent.click(await cardFor(placedTable));

    fireEvent.click(
      await screen.findByRole("tab", { name: dictionary.sidebar.tabs.table })
    );

    expect(screen.getByRole("heading", { name: placedTable.name })).toBeInTheDocument();

    // Placeholder fields until the operational endpoints are wired.
    expect(screen.getByText(dictionary.tableInfo.partySize)).toBeInTheDocument();
    expect(screen.getAllByText(dictionary.tableInfo.placeholder).length).toBeGreaterThan(0);
    expect(screen.getByText("سالن اصلی")).toBeInTheDocument();

    // Only the free-state actions are offered, live for permitted roles.
    expect(
      screen.getByRole("button", { name: dictionary.tableInfo.actionsList.seat })
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: dictionary.tableInfo.actionsList.merge })
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", {
        name: dictionary.tableInfo.actionsList.clean,
      })
    ).not.toBeInTheDocument();
  });

  it("disables the state-legal actions without the permission", async () => {
    renderDiningView({ workspaceRole: "member" });

    fireEvent.click(await cardFor(tablesResponse.tables[0]));

    fireEvent.click(
      await screen.findByRole("tab", { name: dictionary.sidebar.tabs.table })
    );

    // Base UI expresses the disabled state through aria-disabled, not the
    // native disabled attribute.
    expect(
      screen.getByRole("button", { name: dictionary.tableInfo.actionsList.seat })
    ).toBeDisabled();
  });

  it("switches to the merge panel for multiple selected tables", async () => {
    const [first, second] = tablesResponse.tables;
    renderDiningView();

    fireEvent.click(await cardFor(first));
    fireEvent.click(await cardFor(second), { ctrlKey: true });

    fireEvent.click(
      await screen.findByRole("tab", { name: dictionary.sidebar.tabs.table })
    );

    expect(
      screen.getByText(/میز انتخاب شده است/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: dictionary.tableInfo.multiSelect.merge,
      })
    ).toBeEnabled();
  });

  it("falls back to the help tab when the selection clears", async () => {
    const placedTable = tablesResponse.tables[0];
    renderDiningView();

    fireEvent.click(await cardFor(placedTable));

    fireEvent.click(
      await screen.findByRole("tab", { name: dictionary.sidebar.tabs.table })
    );
    expect(screen.getByRole("heading", { name: placedTable.name })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("application", { name: dictionary.canvas.label })
    );

    await waitFor(() => {
      expect(screen.getByText(dictionary.help.title)).toBeInTheDocument();
    });
    expect(
      screen.getByRole("tab", { name: dictionary.sidebar.tabs.table })
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("filters the map live from the filters tab", async () => {
    const [freePlaced, seated] = tablesResponse.tables;
    renderDiningView();

    fireEvent.click(
      await screen.findByRole("tab", { name: dictionary.sidebar.tabs.filters })
    );
    expect(screen.getByRole("heading", { name: dictionary.filters.title })).toBeInTheDocument();

    // Pressing the free chip leaves only free tables on the map.
    fireEvent.click(screen.getByRole("button", { name: dictionary.states.free }));

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: expectedCardLabel(seated) })
      ).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: expectedCardLabel(freePlaced) })
    ).toBeInTheDocument();

    // Resetting restores every card.
    fireEvent.click(screen.getByRole("button", { name: dictionary.filters.reset }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: expectedCardLabel(seated) })
      ).toBeInTheDocument();
    });
  });

  it("takes over the whole viewport as a closed sheet on small screens", async () => {
    mobileState.isMobile = true;
    renderDiningView();

    // The sidebar starts closed on small screens — the sheet overlays, so
    // the map is not docked-padded.
    expect(
      screen.queryByRole("tab", { name: dictionary.sidebar.tabs.help })
    ).not.toBeInTheDocument();
    const mapWrapper = screen.getByRole("application", {
      name: dictionary.canvas.label,
    }).parentElement;

    expect(mapWrapper).not.toHaveStyle({ paddingInlineEnd: "296px" });

    fireEvent.click(
      await screen.findByRole("button", { name: dictionary.sidebar.open })
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: dictionary.sidebar.tabs.help })
    ).toBeInTheDocument();
  });
});
