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
import {
  ActiveWorkspaceContext,
} from "@/app/[lang]/(panel)/services/active-workspace-context";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import type { PanelWorkspace } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import { createPermissionsContextValue } from "@/test/permissions";
import { Toaster } from "@/components/ui/sonner";
import { formatMinorUnits } from "@/lib/format-money";

import menuFa from "@/internalization/dictionaries/menu/fa.json";

vi.mock("../../services/catalog-item-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-item-service")
    >();

  return {
    ...actual,
    getMenuItems: vi.fn(),
    updateMenuItem: vi.fn(),
    archiveMenuItem: vi.fn(),
  };
});

vi.mock("../../services/catalog-category-service", () => ({
  CATALOG_CATEGORIES_PATH: "/v1/workspace/catalog/categories",
  getCategories: vi.fn(),
}));

import {
  archiveMenuItem,
  getMenuItems,
  updateMenuItem,
} from "../../services/catalog-item-service";
import type { GetMenuItemsResponse } from "../../services/catalog-item-service";
import type { MenuItem } from "../../schemas/catalog-item-schema";
import { getCategories } from "../../services/catalog-category-service";
import { ItemsList } from "../ItemsList";

const dictionary = menuFa.items;
const list = dictionary.list;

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
}: RenderListProps = {}) {  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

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

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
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
    // Intl uses NBSP between the currency label and the amount; testing
    // library normalizes the node text, so normalize the expectation too.
    expect(
      within(activeRow!).getByText(
        formatMinorUnits(testItem.basePrice, "IRR", 2, "fa").replace(/\u00a0/g, " ")
      )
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
});
