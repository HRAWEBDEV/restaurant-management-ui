import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { DirectionProvider } from "@/components/ui/direction";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";
import { Toaster } from "@/components/ui/sonner";

import floorFa from "@/internalization/dictionaries/floor/fa.json";

vi.mock("../../services/floor-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/floor-service")
    >();

  return {
    ...actual,
    getTables: vi.fn(),
    getSections: vi.fn(),
    deleteTable: vi.fn(),
    restoreTable: vi.fn(),
  };
});

import {
  deleteTable,
  getSections,
  getTables,
  restoreTable,
} from "../../services/floor-service";
import type {
  GetTablesResponse,
  GetTablesErrorStatus,
} from "../../services/floor-service";
import { TablesList } from "../TablesList";

const dictionary = floorFa.tables;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testSection = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "سالن اصلی",
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function buildTable(
  overrides: Partial<import("../../schemas/floor-table-schema").FloorTable> = {}
): import("../../schemas/floor-table-schema").FloorTable {
  return {
    id: "c2328dd0-1e6c-4f8e-9d43-2b3e6c4b7a10",
    workspaceId,
    sectionId: testSection.id,
    name: "میز ۱۰۱",
    seatCount: 4,
    state: "free",
    posX: 0,
    posY: 0,
    mergedIntoId: null,
    isActive: true,
    createdAt: "2026-01-03T00:00:00.000Z",
    updatedAt: "2026-01-03T00:00:00.000Z",
    ...overrides,
  };
}

const testTable = buildTable();

const tablesResponse: GetTablesResponse = {
  tables: [
    testTable,
    buildTable({
      id: "d5a13c7e-8f42-4b7a-9c1d-6e0f2a4b8c31",
      name: "میز ۱۰۲",
      state: "seated",
    }),
    buildTable({
      id: "e6b24d8f-9a53-4c8b-0d2e-7f1a3b5c9d42",
      name: "میز ۱۰۳",
      state: "free",
      isActive: false,
    }),
  ],
};

vi.mocked(getSections).mockResolvedValue({ sections: [testSection] });
vi.mocked(deleteTable).mockResolvedValue({
  table: { ...testTable, isActive: false },
});

vi.mocked(restoreTable).mockResolvedValue({
  table: { ...testTable, isActive: true },
});

type RenderListProps = {
  /** The effective workspace role; `member` holds no floor grants. */
  workspaceRole?: "admin" | "member";
  /** The tables the engine answers with. */
  data?: GetTablesResponse;
  /** Reject the tables query with an axios error of this status. */
  errorStatus?: GetTablesErrorStatus | 500;
};

function renderList({
  workspaceRole = "admin",
  data = tablesResponse,
  errorStatus,
}: RenderListProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  if (errorStatus) {
    vi.mocked(getTables).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getTables).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <TablesList dictionary={dictionary} />
            <Toaster />
          </PermissionsContext.Provider>
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  return { queryClient };
}

function findRowByName(name: string) {
  return screen.findByText(name).then(() =>
    screen.getByText(name).closest("tr")!
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TablesList", () => {
  it("renders every table with its state and status badges", async () => {
    renderList();

    const freeRow = await findRowByName(testTable.name);
    expect(within(freeRow).getByText(list.state.free)).toBeInTheDocument();
    expect(within(freeRow).getByText(list.status.active)).toBeInTheDocument();

    const seatedRow = screen.getByText("میز ۱۰۲").closest("tr")!;
    expect(
      within(seatedRow).getByText(list.state.seated)
    ).toBeInTheDocument();

    const archivedRow = screen.getByText("میز ۱۰۳").closest("tr")!;
    expect(
      within(archivedRow).getByText(list.status.archived)
    ).toBeInTheDocument();
  });

  it("shows the section name on the table rows", async () => {
    renderList();

    const freeRow = await findRowByName(testTable.name);

    expect(within(freeRow).getByText(testSection.name)).toBeInTheDocument();
  });

  it("filters the tables through the search field", async () => {
    renderList();

    await findRowByName(testTable.name);

    fireEvent.change(screen.getByLabelText(list.search.label), {
      target: { value: "۱۰۲" },
    });

    await waitFor(() => {
      expect(screen.queryByText(testTable.name)).toBeNull();
      expect(screen.getByText("میز ۱۰۲")).toBeInTheDocument();
    });
  });

  it("refetches the tables and sections through the reload button", async () => {
    renderList();

    await findRowByName(testTable.name);
    expect(getTables).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: list.reload }));

    await waitFor(() => {
      expect(getTables).toHaveBeenCalledTimes(2);
    });
    expect(getSections).toHaveBeenCalledTimes(2);
  });

  it("offers the archive action only for free, unmerged, active tables", async () => {
    renderList();

    const freeRow = await findRowByName(testTable.name);

    fireEvent.click(
      within(freeRow).getByRole("button", { name: list.rowMenu.label })
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: list.rowMenu.archive })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.archiveDialog.confirm,
      })
    );

    await waitFor(() => {
      expect(deleteTable).toHaveBeenCalledWith(testTable.id);
    });
    expect(deleteTable).toHaveBeenCalledTimes(1);
  });

  it("offers restore instead of archive on an archived table", async () => {
    renderList();

    await findRowByName(testTable.name);

    const archivedRow = screen.getByText("میز ۱۰۳").closest("tr")!;

    // Archived rows swap the archive action for restore.
    fireEvent.click(
      within(archivedRow).getByRole("button", { name: list.rowMenu.label })
    );

    expect(screen.queryByText(list.rowMenu.archive)).toBeNull();

    fireEvent.click(await screen.findByText(list.rowMenu.restore));

    await waitFor(() => {
      expect(restoreTable).toHaveBeenCalledWith(
        "e6b24d8f-9a53-4c8b-0d2e-7f1a3b5c9d42"
      );
    });
    expect(deleteTable).not.toHaveBeenCalled();
  });

  it("shows the merged-restore conflict toast when restore is rejected with 409", async () => {
    vi.mocked(restoreTable).mockRejectedValueOnce(
      Object.assign(new Error("409"), {
        isAxiosError: true,
        response: { status: 409 },
      })
    );

    renderList();

    await findRowByName(testTable.name);

    const archivedRow = screen.getByText("میز ۱۰۳").closest("tr")!;
    fireEvent.click(
      within(archivedRow).getByRole("button", { name: list.rowMenu.label })
    );
    fireEvent.click(await screen.findByText(list.rowMenu.restore));

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.restoreBlocked)
      ).toBeInTheDocument();
    });
  });

  it("shows the tables error message on a 403 response", async () => {
    renderList({ errorStatus: 403 });

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.forbidden)
      ).toBeInTheDocument();
    });
  });

  it("hides the create button and row menus for members without floor grants", async () => {
    renderList({ workspaceRole: "member" });

    await findRowByName(testTable.name);

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: list.rowMenu.label })
    ).toBeNull();
  });

  it("selects and deselects a row when the row is clicked", async () => {
    renderList();

    const freeRow = await findRowByName(testTable.name);
    expect(freeRow).toHaveAttribute("aria-selected", "false");

    fireEvent.click(freeRow);
    expect(freeRow).toHaveAttribute("aria-selected", "true");
    expect(freeRow).toHaveAttribute("data-state", "selected");

    // Clicking again toggles the selection back off.
    fireEvent.click(freeRow);
    expect(freeRow).toHaveAttribute("aria-selected", "false");
    expect(freeRow).not.toHaveAttribute("data-state");
  });

  it("keeps other rows' selections independent", async () => {
    renderList();

    const freeRow = await findRowByName(testTable.name);
    const seatedRow = screen.getByText("میز ۱۰۲").closest("tr")!;

    fireEvent.click(freeRow);
    fireEvent.click(seatedRow);

    expect(freeRow).toHaveAttribute("aria-selected", "true");
    expect(seatedRow).toHaveAttribute("aria-selected", "true");

    fireEvent.click(freeRow);

    expect(freeRow).toHaveAttribute("aria-selected", "false");
    expect(seatedRow).toHaveAttribute("aria-selected", "true");
  });

  it("does not toggle selection when the row menu opens", async () => {
    renderList();

    const freeRow = await findRowByName(testTable.name);

    fireEvent.click(
      within(freeRow).getByRole("button", { name: list.rowMenu.label })
    );

    expect(freeRow).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
