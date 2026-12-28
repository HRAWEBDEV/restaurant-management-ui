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
import {
  ActiveWorkspaceContext,
} from "@/app/[lang]/(panel)/services/active-workspace-context";
import type { PanelWorkspace } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import { createPermissionsContextValue } from "@/test/permissions";
import { Toaster } from "@/components/ui/sonner";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock("../../services/inventory-ingredient-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-ingredient-service")
    >();

  return {
    ...actual,
    getIngredients: vi.fn(),
    deleteIngredient: vi.fn(),
  };
});

vi.mock("../../services/inventory-supplier-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-supplier-service")
    >();

  return {
    ...actual,
    getSuppliers: vi.fn(),
  };
});

import {
  getIngredients,
  deleteIngredient,
} from "../../services/inventory-ingredient-service";
import { getSuppliers } from "../../services/inventory-supplier-service";
import type {
  GetIngredientsErrorStatus,
  GetIngredientsResponse,
} from "../../services/inventory-ingredient-service";
import { IngredientsList } from "../IngredientsList";

const dictionary = inventoryFa.ingredients;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const supplierId = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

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

const testIngredientA = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "آرد گندم",
  baseUnit: "gram" as const,
  costPerBaseUnit: 50000,
  supplierId: null as string | null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testIngredientB = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "شکر",
  baseUnit: "gram" as const,
  costPerBaseUnit: 30000,
  supplierId,
  isActive: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const testSupplier = {
  id: supplierId,
  workspaceId,
  name: "خواربار مرکزی",
  email: null,
  phone: null,
  notes: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const response: GetIngredientsResponse = {
  ingredients: [testIngredientA, testIngredientB],
};

type RenderListProps = {
  /** The effective workspace role; `member` holds no inventory grants. */
  workspaceRole?: "admin" | "member";
  /** The ingredients the engine answers with. */
  data?: GetIngredientsResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the ingredients query with an axios error of this status. */
  errorStatus?: GetIngredientsErrorStatus | 500;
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
    vi.mocked(getIngredients).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getIngredients).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getIngredients).mockResolvedValue(data);
  }

  vi.mocked(getSuppliers).mockResolvedValue({ suppliers: [testSupplier] });

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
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
              <IngredientsList dictionary={dictionary} />
              <Toaster />
            </PermissionsContext.Provider>
          </ActiveWorkspaceContext.Provider>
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

describe("IngredientsList", () => {
  it("renders every ingredient with its supplier join and state badge", async () => {
    renderList();

    const rowA = await findRowByName("آرد گندم");
    const rowB = await findRowByName("شکر");

    expect(within(rowA!).getByText(list.active)).toBeInTheDocument();
    expect(within(rowA!).getByText(list.noSupplier)).toBeInTheDocument();
    // The supplier column resolves the id through the suppliers query.
    expect(within(rowB!).getByText("خواربار مرکزی")).toBeInTheDocument();
    expect(within(rowB!).getByText(list.archived)).toBeInTheDocument();
  });

  it("renders the cost in major units with the workspace currency", async () => {
    renderList();

    const rowA = await findRowByName("آرد گندم");

    // minorUnits 2 → 50000 minor units render as "500" major units, in the
    // active locale's digits (fa).
    expect(within(rowA!).getByText("۵۰۰٫۰۰")).toBeInTheDocument();
  });

  it("keeps the create button hidden for a role without the create grant", () => {
    renderList({ workspaceRole: "member" });

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).not.toBeInTheDocument();
  });

  it("keeps the search disabled and shows the loading bar while pending", () => {
    renderList({ pending: true });

    expect(
      screen.getByRole("progressbar", { name: dictionary.loading })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(list.search.label)).toBeDisabled();
  });

  it("filters the rows by the search query", async () => {
    renderList();

    const search = await screen.findByLabelText(list.search.label);
    fireEvent.change(search, { target: { value: "آرد" } });

    await waitFor(() => {
      expect(screen.queryByText("شکر")).not.toBeInTheDocument();
    });
    expect(screen.getByText("آرد گندم")).toBeInTheDocument();
  });

  it("shows the empty message when no ingredient exists", async () => {
    renderList({ data: { ingredients: [] } });

    expect(await screen.findByText(list.empty)).toBeInTheDocument();
  });

  it("shows the filtered-empty message when the search matches nothing", async () => {
    renderList();

    const search = await screen.findByLabelText(list.search.label);
    fireEvent.change(search, { target: { value: "نمک" } });

    await waitFor(() => {
      expect(screen.getByText(list.emptyFiltered)).toBeInTheDocument();
    });
  });

  it("deletes an unreferenced ingredient and toasts the deleted state", async () => {
    // The response's isActive = true signals the engine hard-deleted it.
    vi.mocked(deleteIngredient).mockResolvedValue({
      ingredient: { ...testIngredientA, isActive: true },
    });

    renderList();

    await findRowByName("آرد گندم");

    const row = screen.getByText("آرد گندم").closest("tr")!;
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
      expect(deleteIngredient).toHaveBeenCalledWith(testIngredientA.id);
      expect(screen.getByText(dictionary.toasts.deleted)).toBeInTheDocument();
    });
  });

  it("toasts the archived state when the engine keeps a referenced ingredient", async () => {
    // isActive = false in the delete response: the ingredient was in use
    // and got archived instead.
    vi.mocked(deleteIngredient).mockResolvedValue({
      ingredient: { ...testIngredientB, isActive: false },
    });

    renderList();

    await findRowByName("شکر");

    const row = screen.getByText("شکر").closest("tr")!;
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
      expect(screen.getByText(dictionary.toasts.archived)).toBeInTheDocument();
    });
  });

  it("shows the forbidden toast on a 403 delete", async () => {
    vi.mocked(deleteIngredient).mockRejectedValue(
      Object.assign(new Error("403"), {
        isAxiosError: true,
        response: { status: 403 },
      })
    );

    renderList();

    await findRowByName("آرد گندم");

    const row = screen.getByText("آرد گندم").closest("tr")!;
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
      expect(
        screen.getByText(dictionary.toasts.errors.forbidden)
      ).toBeInTheDocument();
    });
  });

  it("renders the generic error state when the query fails", async () => {
    renderList({ errorStatus: 500 });

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.generic)
      ).toBeInTheDocument();
    });
  });

  it("selects and deselects a row when the row is clicked", async () => {
    renderList();

    const rowA = (await findRowByName("آرد گندم"))!;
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

    const rowA = (await findRowByName("آرد گندم"))!;
    const rowB = screen.getByText("شکر").closest("tr")!;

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

    const rowA = (await findRowByName("آرد گندم"))!;

    fireEvent.click(
      within(rowA).getByRole("button", { name: list.rowMenu.label })
    );

    expect(rowA).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
