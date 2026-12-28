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
import { usePathname, useRouter } from "next/navigation";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { DirectionProvider } from "@/components/ui/direction";
import {
  ActiveWorkspaceContext,
} from "@/app/[lang]/(panel)/services/active-workspace-context";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import type { PanelWorkspace } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import { createPermissionsContextValue } from "@/test/permissions";
import { Toaster } from "@/components/ui/sonner";
import { formatMinorUnitsNumber } from "@/lib/format-money";

import menuFa from "@/internalization/dictionaries/menu/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  usePathname: vi.fn(),
}));

vi.mock("../../services/catalog-item-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-item-service")
    >();

  return {
    ...actual,
    getMenuItems: vi.fn(),
    getMenuItemById: vi.fn(),
    getItemVariants: vi.fn(),
    updateMenuItem: vi.fn(),
    archiveMenuItem: vi.fn(),
  };
});

vi.mock("../../services/catalog-category-service", () => ({
  CATALOG_CATEGORIES_PATH: "/v1/workspace/catalog/categories",
  getCategories: vi.fn(),
}));

vi.mock("../../services/catalog-settings-service", () => ({
  CATALOG_TAX_CLASSES_PATH: "/v1/workspace/catalog/tax-classes",
  CATALOG_STATIONS_PATH: "/v1/workspace/catalog/stations",
  getTaxClasses: vi.fn().mockResolvedValue({ taxClasses: [] }),
  getStations: vi.fn().mockResolvedValue({ stations: [] }),
}));

import {
  archiveMenuItem,
  getMenuItemById,
  getItemVariants,
  getMenuItems,
  updateMenuItem,
} from "../../services/catalog-item-service";
import type {
  GetMenuItemResponse,
  GetMenuItemsResponse,
} from "../../services/catalog-item-service";
import type { MenuItem } from "../../schemas/catalog-item-schema";
import { getCategories } from "../../services/catalog-category-service";
import { ItemsList } from "../ItemsList";

const dictionary = menuFa.items;
const list = dictionary.list;

// The price column states the workspace currency once, in its header.
const priceHeader = `${list.columns.price} (IRR)`;

// Intl uses NBSP between number groups; testing library normalizes node
// text, so normalize the expectations too.
function priceCellText(amount: number) {
  return formatMinorUnitsNumber(amount, 2, "fa").replace(/\u00a0/g, " ");
}

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const categoryId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

const testWorkspace: PanelWorkspace = {
  id: workspaceId,
  organizationId: "1b671a64-40d5-491e-99b0-da01ff1f3341",
  name: "شعبه مرکزی",
  slug: "main",
  description: null,
  currency: "IRR",
  timezone: "Asia/Tehran",
  businessDayBoundary: "04:00",
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  minorUnits: 2,
};

const testCategory = {
  id: categoryId,
  workspaceId,
  name: "دسته اصلی",
  description: null,
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testItem: MenuItem = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  categoryId,
  name: "چلوکباب",
  description: null,
  image: null,
  basePrice: 125000,
  taxClassId: null,
  stationId: null,
  isActive: true,
  isSoldOut: false,
  soldOutUntil: null,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const soldOutItem: MenuItem = {
  ...testItem,
  id: "4f2504e0-4f89-41d3-9a0c-0305e82c3302",
  name: "نوشابه",
  basePrice: 15000,
  categoryId: null,
  isActive: false,
  isSoldOut: true,
};

const response: GetMenuItemsResponse = {
  items: [testItem, soldOutItem],
  total: 2,
};

vi.mocked(archiveMenuItem).mockResolvedValue({
  item: { ...testItem, isActive: false },
});

type RenderListProps = {
  /** The effective workspace role; `member` holds no catalog grants. */
  workspaceRole?: "admin" | "member";
  /** The page the engine answers with. */
  data?: GetMenuItemsResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the items query with an axios error of this status. */
  errorStatus?: 400 | 401 | 403 | 500;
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

  const routerPush = vi.fn();

  vi.mocked(useRouter).mockReturnValue({
    push: routerPush,
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  } as unknown as ReturnType<typeof useRouter>);
  vi.mocked(usePathname).mockReturnValue("/fa/main/central/menu/items");

  vi.mocked(getCategories).mockResolvedValue({
    categories: [testCategory],
  });

  if (pending) {
    vi.mocked(getMenuItems).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getMenuItems).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getMenuItems).mockResolvedValue(data);
  }

  // The editor dialog resolves its item through the single-item query;
  // it shares the cache, so the mock only needs to answer once.
  vi.mocked(getMenuItemById).mockResolvedValue({
    item: testItem,
  } as GetMenuItemResponse);
  vi.mocked(getItemVariants).mockResolvedValue({ variants: [] });

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <DictionaryProvider
        activity={activityFa}
        meta={metaFa}
        shared={sharedFa}
        settings={settingsFa}
        shortcuts={shortcutsFa}
      >
        <LocaleProvider locale="fa">
          <DirectionProvider direction="rtl">
            <ActiveWorkspaceContext.Provider
              value={{
                activeOrganization: null,
                activeWorkspace: testWorkspace,
                switchToWorkspace: vi.fn(),
              }}
            >
              <PermissionsContext.Provider value={permissionStubs}>
                <ItemsList dictionary={dictionary} searchDebounceMs={0} />
                <Toaster />
              </PermissionsContext.Provider>
            </ActiveWorkspaceContext.Provider>
          </DirectionProvider>
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );

  return { view, queryClient, routerPush };
}

async function findRowByName(name: string) {
  await screen.findByText(name);

  return screen.getByText(name).closest("tr");
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ItemsList", () => {
  it("renders every item with its status badges", async () => {
    renderList();

    const activeRow = await findRowByName(testItem.name);
    expect(activeRow).not.toBeNull();
    expect(within(activeRow!).getByText(list.status.active)).toBeInTheDocument();

    const archivedRow = screen.getByText(soldOutItem.name).closest("tr");
    expect(archivedRow).not.toBeNull();
    expect(
      within(archivedRow!).getByText(list.status.archived)
    ).toBeInTheDocument();
    expect(
      within(archivedRow!).getByText(list.status.soldOut)
    ).toBeInTheDocument();
  });

  it("shows the category name and the formatted price", async () => {
    renderList();

    const activeRow = await findRowByName(testItem.name);
    expect(within(activeRow!).getByText(testCategory.name)).toBeInTheDocument();
    // The cells carry the plain amount; the currency lives in the header.
    expect(
      within(activeRow!).getByText(priceCellText(testItem.basePrice))
    ).toBeInTheDocument();

    const uncategorizedRow = screen.getByText(soldOutItem.name).closest("tr");
    expect(
      within(uncategorizedRow!).getByText(list.noCategory)
    ).toBeInTheDocument();
  });

  it("keeps the filters disabled and shows the loading bar while pending", () => {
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

  it("shows the empty message when the workspace has no items", async () => {
    renderList({ data: { items: [], total: 0 } });

    await screen.findByText(list.empty);
  });

  it("applies the debounced search as a server filter", async () => {
    renderList();

    await screen.findByText(testItem.name);

    // The engine answers with no matches once `q` is applied.
    vi.mocked(getMenuItems).mockImplementation((query) =>
      query?.q
        ? Promise.resolve({ items: [], total: 0 })
        : Promise.resolve(response)
    );

    fireEvent.change(screen.getByLabelText(list.search.label), {
      target: { value: "دسری" },
    });

    await screen.findByText(list.emptyFiltered);

    const lastCall = vi.mocked(getMenuItems).mock.calls.at(-1)?.[0];

    expect(lastCall?.q).toBe("دسری");
  });

  it("hides the create button without the catalog item create grant", () => {
    renderList({ workspaceRole: "member" });

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).toBeNull();
  });

  it("archives an item after confirmation", async () => {
    renderList();

    await findRowByName(testItem.name);

    const activeRow = screen.getByText(testItem.name).closest("tr")!;
    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(await screen.findByText(list.rowMenu.archive));

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.archiveDialog.confirm,
      })
    );

    await waitFor(() => {
      expect(archiveMenuItem).toHaveBeenCalledWith(testItem.id);
    });
  });

  it("restores an archived item", async () => {
    renderList();

    await findRowByName(soldOutItem.name);

    const archivedRow = screen.getByText(soldOutItem.name).closest("tr")!;
    fireEvent.click(
      within(archivedRow).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(await screen.findByText(list.rowMenu.restore));

    await waitFor(() => {
      expect(updateMenuItem).toHaveBeenCalledWith(soldOutItem.id, {
        isActive: true,
      });
    });
  });

  it("opens the quick edit dialog from the row action", async () => {
    renderList();

    await findRowByName(testItem.name);

    const activeRow = screen.getByText(testItem.name).closest("tr")!;
    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(await screen.findByText(list.rowMenu.edit));

    expect(
      await screen.findByText(dictionary.form.editTitle)
    ).toBeInTheDocument();
  });

  it("opens the item editor dialog on the chosen tab from the row actions", async () => {
    renderList();

    await findRowByName(testItem.name);

    const activeRow = screen.getByText(testItem.name).closest("tr")!;
    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(await screen.findByText(dictionary.editor.tabs.variants));

    // The dialog titles the editor with the item name (the row cell keeps
    // its own copy) and the variants panel mounts on the active tab.
    await waitFor(() => {
      expect(screen.getAllByText(testItem.name)).toHaveLength(2);
    });
    expect(
      await screen.findByText(dictionary.editor.variants.empty)
    ).toBeInTheDocument();
    expect(getMenuItemById).toHaveBeenCalledWith(testItem.id);
  });

  it("renders resize handles only on the resizable columns", async () => {
    renderList();

    await screen.findByText(testItem.name);

    const separators = screen.getAllByRole("separator");

    expect(separators).toHaveLength(5);
    expect(
      screen.queryByRole("separator", {
        name: list.resizeColumn.replace("{column}", list.columns.actions),
      })
    ).toBeNull();
  });

  it("resizes a column with the keyboard and resets it on double click", async () => {
    renderList();

    await screen.findByText(testItem.name);

    const handle = screen.getByRole("separator", {
      name: list.resizeColumn.replace("{column}", list.columns.name),
    });

    // The fa locale is RTL: the inline-end handle edge is the left border,
    // so ArrowLeft widens and ArrowRight shrinks.
    expect(handle).toHaveAttribute("aria-valuenow", "220");

    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    expect(handle).toHaveAttribute("aria-valuenow", "244");

    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(handle).toHaveAttribute("aria-valuenow", "220");

    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    fireEvent.doubleClick(handle);
    expect(handle).toHaveAttribute("aria-valuenow", "220");
  });

  it("resizes a column by dragging through TanStack's resize handler", async () => {
    renderList();

    await screen.findByText(testItem.name);

    const handle = screen.getByRole("separator", {
      name: list.resizeColumn.replace("{column}", priceHeader),
    });

    expect(handle).toHaveAttribute("aria-valuenow", "140");

    // TanStack installs document-level move/up listeners on drag start.
    fireEvent.mouseDown(handle, { clientX: 0 });
    // RTL: a negative client delta widens the column.
    fireEvent.mouseMove(document, { clientX: -40 });
    fireEvent.mouseUp(document, { clientX: -40 });

    expect(handle).toHaveAttribute("aria-valuenow", "180");
  });

  it("hides and shows a column through the columns manager", async () => {
    renderList();

    await screen.findByText(testItem.name);

    expect(screen.getByText(priceHeader)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: list.columnsManager.label })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: priceHeader })
    );

    // The menu stays open so several columns can be toggled in a row.
    expect(
      screen.getByRole("menuitemcheckbox", { name: priceHeader })
    ).toHaveAttribute("aria-checked", "false");
    // Scope to the table: the open menu item itself carries the column label.
    const tableElement = screen.getByRole("table");
    expect(within(tableElement).queryByText(priceHeader)).toBeNull();
    expect(within(tableElement).queryByText(priceCellText(testItem.basePrice))).toBeNull();
    // The name column is untouched.
    expect(within(tableElement).getByText(testItem.name)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("menuitemcheckbox", { name: priceHeader })
    );

    expect(within(tableElement).getByText(priceHeader)).toBeInTheDocument();
    expect(within(tableElement).getByText(priceCellText(testItem.basePrice))).toBeInTheDocument();
  });

  it("refetches the items through the reload button", async () => {
    renderList();

    await screen.findByText(testItem.name);
    expect(getMenuItems).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: list.reload }));

    await waitFor(() => {
      expect(getMenuItems).toHaveBeenCalledTimes(2);
    });
  });

  it("disables the first and last page buttons on a single page", async () => {
    renderList();

    await screen.findByText(testItem.name);

    expect(
      screen.getByRole("button", { name: list.pagination.first })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: list.pagination.last })
    ).toBeDisabled();
  });

  it("pins actions to the end and offers no pin control on image/actions", async () => {
    renderList();

    await screen.findByText(testItem.name);

    const actionsHead = screen.getByText(list.columns.actions).closest("th")!;

    // The end region holds only actions, so its logical end offset is 0.
    // (jsdom exposes logical insets via the `inset-inline-*` style
    // attribute, not as camelCase CSSStyleDeclaration properties.)
    expect(actionsHead.classList.contains("sticky")).toBe(true);
    expect(actionsHead.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    const actionsCell = screen
      .getByText(testItem.name)
      .closest("tr")!
      .querySelector("td:last-child")!;
    expect(actionsCell.classList.contains("sticky")).toBe(true);
    expect(actionsCell.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    const pinLabel = list.pinColumn.replace("{column}", list.columns.name);
    expect(screen.getByRole("button", { name: pinLabel })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: list.pinColumn.replace("{column}", list.columns.actions),
      })
    ).toBeNull();
    // Exactly the five non-fixed columns offer the pin control.
    expect(screen.getAllByRole("button", { name: /سنجاق کردن ستون/ })).toHaveLength(
      5
    );
  });

  it("pins a column to the start and unpins it again", async () => {
    renderList();

    await screen.findByText(testItem.name);

    const headerRow = screen.getByText(priceHeader).closest("tr")!;

    // Initial order: image, name, ...
    expect(
      within(headerRow.children[1] as HTMLElement).getByText(list.columns.name)
    ).toBeInTheDocument();

    const pinLabel = list.pinColumn.replace("{column}", list.columns.name);
    fireEvent.click(screen.getByRole("button", { name: pinLabel }));
    fireEvent.click(await screen.findByText(list.pinToStart));

    // Name now leads the header and its head sticks at the region start.
    const nameHead = screen.getByText(list.columns.name).closest("th")!;
    expect(headerRow.children[0]).toBe(nameHead);
    expect(nameHead.classList.contains("sticky")).toBe(true);
    expect(nameHead.getAttribute("style")).toContain(
      "inset-inline-start: 0px"
    );

    // Row cells follow the same pin-ordered model.
    const row = screen.getByText(testItem.name).closest("tr")!;
    expect(
      within(row.children[0] as HTMLElement).getByText(testItem.name)
    ).toBeInTheDocument();

    // The pin menu now offers the unpin action.
    fireEvent.click(screen.getByRole("button", { name: pinLabel }));
    fireEvent.click(await screen.findByText(list.unpin));

    expect(
      within(headerRow.children[1] as HTMLElement).getByText(list.columns.name)
    ).toBeInTheDocument();
  });

  it("selects and deselects a row when the row is clicked", async () => {
    renderList();

    await screen.findByText(testItem.name);
    const activeRow = screen.getByText(testItem.name).closest("tr")!;
    expect(activeRow).toHaveAttribute("aria-selected", "false");

    fireEvent.click(activeRow);
    expect(activeRow).toHaveAttribute("aria-selected", "true");
    expect(activeRow).toHaveAttribute("data-state", "selected");

    // Clicking again toggles the selection back off.
    fireEvent.click(activeRow);
    expect(activeRow).toHaveAttribute("aria-selected", "false");
    expect(activeRow).not.toHaveAttribute("data-state");
  });

  it("keeps other rows' selections independent", async () => {
    renderList();

    await screen.findByText(testItem.name);
    const activeRow = screen.getByText(testItem.name).closest("tr")!;
    const archivedRow = screen.getByText(soldOutItem.name).closest("tr")!;

    fireEvent.click(activeRow);
    fireEvent.click(archivedRow);

    expect(activeRow).toHaveAttribute("aria-selected", "true");
    expect(archivedRow).toHaveAttribute("aria-selected", "true");

    fireEvent.click(activeRow);

    expect(activeRow).toHaveAttribute("aria-selected", "false");
    expect(archivedRow).toHaveAttribute("aria-selected", "true");
  });

  it("does not toggle selection when the row menu opens", async () => {
    renderList();

    await screen.findByText(testItem.name);
    const activeRow = screen.getByText(testItem.name).closest("tr")!;

    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );

    expect(activeRow).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
