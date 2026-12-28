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

import menuFa from "@/internalization/dictionaries/menu/fa.json";

vi.mock("../../services/catalog-station-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-station-service")
    >();

  return {
    ...actual,
    getStations: vi.fn(),
    deleteStation: vi.fn(),
    reorderStations: vi.fn(),
  };
});

import {
  getStations,
  deleteStation,
} from "../../services/catalog-station-service";
import type {
  GetStationsResponse,
  GetStationsErrorStatus,
} from "../../services/catalog-station-service";
import { StationsList } from "../StationsList";

const dictionary = menuFa.stations;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testStationA = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "آشپزخانه گرم",
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testStationB = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "ایستگاه سرد",
  position: 1,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const response: GetStationsResponse = {
  stations: [testStationA, testStationB],
};

vi.mocked(deleteStation).mockResolvedValue({ station: testStationA });

type RenderListProps = {
  /** The effective workspace role; `member` holds no catalog grants. */
  workspaceRole?: "admin" | "member";
  /** The stations the engine answers with. */
  data?: GetStationsResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the stations query with an axios error of this status. */
  errorStatus?: GetStationsErrorStatus | 500;
};

function renderList({
  workspaceRole = "admin",
  data = response,
  pending = false,
  errorStatus,
}: RenderListProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  if (pending) {
    vi.mocked(getStations).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getStations).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getStations).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <StationsList dictionary={dictionary} />
            <Toaster />
          </PermissionsContext.Provider>
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  return { view, queryClient };
}

async function findRowByName(name: string) {
  await screen.findByText(name);

  return screen.getByText(name).closest("tr");
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("StationsList", () => {
  it("renders every station with its created-at cell", async () => {
    renderList();

    const rowA = await findRowByName(testStationA.name);
    expect(rowA).not.toBeNull();

    const rowB = screen.getByText(testStationB.name).closest("tr");
    expect(rowB).not.toBeNull();
  });

  it("refetches the stations through the reload button", async () => {
    renderList();

    await findRowByName(testStationA.name);
    expect(getStations).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: list.reload }));

    await waitFor(() => {
      expect(getStations).toHaveBeenCalledTimes(2);
    });
  });

  it("hides and shows a column through the columns manager", async () => {
    renderList();

    await findRowByName(testStationA.name);

    const tableElement = screen.getByRole("table");

    expect(
      screen.getAllByText(list.columns.createdAt).length
    ).toBeGreaterThan(0);

    fireEvent.click(
      screen.getByRole("button", { name: list.columnsManager.label })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: list.columns.createdAt })
    );

    // The menu stays open; the header and the created-at cells disappear
    // together (the open menu item carries the same label, so scope to the
    // table).
    expect(
      within(tableElement).queryByText(list.columns.createdAt)
    ).toBeNull();

    fireEvent.click(
      screen.getByRole("menuitemcheckbox", { name: list.columns.createdAt })
    );

    expect(
      within(tableElement).getByText(list.columns.createdAt)
    ).toBeInTheDocument();
  });

  it("keeps the search disabled and shows the loading bar while pending", () => {
    renderList({ pending: true });

    expect(screen.getByLabelText(list.search.label)).toBeDisabled();
    expect(
      screen.getByRole("progressbar", { name: dictionary.loading })
    ).toBeInTheDocument();
  });

  it("shows the forbidden message when the query is rejected with 403", async () => {
    renderList({ errorStatus: 403 });

    await screen.findByText(dictionary.toasts.errors.forbidden);
  });

  it("shows the empty message when the workspace has no stations", async () => {
    renderList({ data: { stations: [] } });

    await screen.findByText(list.empty);
  });

  it("shows the filtered empty message when no station matches the search", async () => {
    renderList();

    await findRowByName(testStationA.name);

    const search = screen.getByLabelText(list.search.label) as HTMLInputElement;
    fireEvent.change(search, { target: { value: "دسری" } });

    await screen.findByText(list.emptyFiltered);
  });

  it("hides the create button without the catalog station create grant", () => {
    renderList({ workspaceRole: "member" });

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).toBeNull();
  });

  it("renders no row menu without the update and delete grants", async () => {
    renderList({ workspaceRole: "member" });

    await findRowByName(testStationA.name);

    expect(
      screen.queryByRole("button", { name: list.rowMenu.label })
    ).toBeNull();
  });

  it("renders resize handles only on the resizable columns", async () => {
    renderList();

    await findRowByName(testStationA.name);

    // name and createdAt are resizable; handle and actions are not.
    const separators = screen.getAllByRole("separator");

    expect(separators).toHaveLength(2);
  });

  it("deletes a station after confirmation", async () => {
    renderList();

    await findRowByName(testStationA.name);

    const row = screen.getByText(testStationA.name).closest("tr")!;
    fireEvent.click(
      row.querySelector('button[aria-label="' + list.rowMenu.label + '"]')!
    );

    fireEvent.click(await screen.findByText(list.rowMenu.delete));

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.deleteDialog.confirm,
      })
    );

    await waitFor(() => {
      expect(deleteStation).toHaveBeenCalledWith(testStationA.id);
    });
  });

  it("selects and deselects a row when the row is clicked", async () => {
    renderList();

    await screen.findByText(testStationA.name);
    const rowA = screen.getByText(testStationA.name).closest("tr")!;
    expect(rowA).toHaveAttribute("aria-selected", "false");

    fireEvent.click(rowA);
    expect(rowA).toHaveAttribute("aria-selected", "true");
    expect(rowA).toHaveAttribute("data-state", "selected");

    // Clicking again toggles the selection back off.
    fireEvent.click(rowA);
    expect(rowA).toHaveAttribute("aria-selected", "false");
    expect(rowA).not.toHaveAttribute("data-state");
  });

  it("keeps other rows' selections independent", async () => {
    renderList();

    await screen.findByText(testStationA.name);
    const rowA = screen.getByText(testStationA.name).closest("tr")!;
    const rowB = screen.getByText(testStationB.name).closest("tr")!;

    fireEvent.click(rowA);
    fireEvent.click(rowB);

    expect(rowA).toHaveAttribute("aria-selected", "true");
    expect(rowB).toHaveAttribute("aria-selected", "true");

    fireEvent.click(rowA);

    expect(rowA).toHaveAttribute("aria-selected", "false");
    expect(rowB).toHaveAttribute("aria-selected", "true");
  });

  it("does not toggle selection when the row menu opens", async () => {
    renderList();

    await screen.findByText(testStationA.name);

    const rowA = screen.getByText(testStationA.name).closest("tr")!;
    fireEvent.click(
      rowA.querySelector('button[aria-label="' + list.rowMenu.label + '"]')!
    );

    expect(rowA).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });

  it("does not toggle selection when the drag handle is clicked", async () => {
    renderList();

    await screen.findByText(testStationA.name);
    const rowA = screen.getByText(testStationA.name).closest("tr")!;

    fireEvent.click(
      within(rowA).getByRole("button", { name: list.dragHandle })
    );

    expect(rowA).toHaveAttribute("aria-selected", "false");
  });
});
