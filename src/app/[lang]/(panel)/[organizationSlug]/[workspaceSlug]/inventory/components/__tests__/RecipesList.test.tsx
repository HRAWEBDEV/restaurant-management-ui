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
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { DirectionProvider } from "@/components/ui/direction";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";
import { Toaster } from "@/components/ui/sonner";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";

vi.mock("../../services/inventory-recipe-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-recipe-service")
    >();

  return {
    ...actual,
    getRecipes: vi.fn(),
    getRecipe: vi.fn(),
  };
});

vi.mock("../../../menu/services/catalog-item-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../../menu/services/catalog-item-service")
    >();

  return {
    ...actual,
    getMenuItems: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getItemVariants: vi.fn().mockResolvedValue({ variants: [] }),
  };
});

vi.mock("../../services/inventory-ingredient-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-ingredient-service")
    >();

  return {
    ...actual,
    getIngredients: vi.fn().mockResolvedValue({ ingredients: [] }),
  };
});

vi.mock("../../services/inventory-conversion-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-conversion-service")
    >();

  return {
    ...actual,
    getConversions: vi.fn().mockResolvedValue({ conversions: [] }),
  };
});

import { getRecipes, getRecipe } from "../../services/inventory-recipe-service";
import type {
  GetRecipesErrorStatus,
  GetRecipesResponse,
} from "../../services/inventory-recipe-service";
import type { RecipeDetail } from "../../schemas/inventory-recipe-schema";
import { RecipesList } from "../RecipesList";

const dictionary = inventoryFa.recipes;
const list = dictionary.list;

const menuItemId = "1b671a64-40d5-491e-99b0-da01ff1f3341";
const variantId = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

const testRecipeA: GetRecipesResponse["recipes"][number] = {
  id: "6f9619ff-8b86-d011-b42d-00cf4fc964ff",
  menuItemId,
  variantId: null,
  version: 2,
  yieldQty: 4,
  isCurrent: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  menuItemName: "پیتزا مارگاریتا",
};

const testRecipeB: GetRecipesResponse["recipes"][number] = {
  id: "b2f0e44a-0f25-4bb8-8f0f-2e0dd3aa7d21",
  menuItemId: "2f0e44a0-0f25-4bb8-8f0f-2e0dd3aa7d22",
  variantId,
  version: 1,
  yieldQty: 2.5,
  isCurrent: true,
  createdAt: "2026-01-03T00:00:00.000Z",
  updatedAt: "2026-01-03T00:00:00.000Z",
  menuItemName: "لازانیا",
};

const response: GetRecipesResponse = {
  recipes: [testRecipeA, testRecipeB],
};

const testRecipeDetail: RecipeDetail = {
  ...testRecipeA,
  lines: [],
};

type RenderListProps = {
  /** The effective workspace role; `member` holds no inventory grants. */
  workspaceRole?: "admin" | "member";
  /** The recipes the engine answers with. */
  data?: GetRecipesResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the recipes query with an axios error of this status. */
  errorStatus?: GetRecipesErrorStatus | 500;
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
    vi.mocked(getRecipes).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getRecipes).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getRecipes).mockResolvedValue(data);
  }

  vi.mocked(getRecipe).mockResolvedValue({ recipe: testRecipeDetail });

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
            <PermissionsContext.Provider value={permissionStubs}>
              <RecipesList dictionary={dictionary} />
              <Toaster />
            </PermissionsContext.Provider>
          </DirectionProvider>
        </LocaleProvider>
      </DictionaryProvider>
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

describe("RecipesList", () => {
  it("renders every recipe with its version and yield", async () => {
    renderList();

    const formatQuantity = (value: number) =>
      new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 4 }).format(value);

    const rowA = await findRowByName("پیتزا مارگاریتا");

    expect(within(rowA!).getByText("2")).toBeInTheDocument();
    expect(within(rowA!).getByText(formatQuantity(4))).toBeInTheDocument();
    expect(within(rowA!).getByText(list.variantScopeAll)).toBeInTheDocument();

    const rowB = screen.getByText("لازانیا").closest("tr")!;

    expect(
      within(rowB).getByText(formatQuantity(2.5))
    ).toBeInTheDocument();
    expect(within(rowB).getByText(list.variantScopeSpecific)).toBeInTheDocument();
  });

  it("renders the create button only with the recipe-create grant", () => {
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

  it("filters the rows by the search query on the item name", async () => {
    renderList();

    const search = await screen.findByLabelText(list.search.label);
    fireEvent.change(search, { target: { value: "لازانیا" } });

    await waitFor(() => {
      expect(screen.queryByText("پیتزا مارگاریتا")).not.toBeInTheDocument();
    });
    expect(screen.getByText("لازانیا")).toBeInTheDocument();
  });

  it("shows the empty message when the workspace has no recipes", async () => {
    renderList({ data: { recipes: [] } });

    expect(await screen.findByText(list.empty)).toBeInTheDocument();
  });

  it("opens the revise dialog with the engine's detail read", async () => {
    renderList();

    await findRowByName("پیتزا مارگاریتا");

    const row = screen.getByText("پیتزا مارگاریتا").closest("tr")!;
    fireEvent.click(
      row.querySelector('button[aria-label="' + list.rowMenu.label + '"]')!
    );
    fireEvent.click(await screen.findByText(list.rowMenu.revise));

    await waitFor(() => {
      expect(getRecipe).toHaveBeenCalledWith(testRecipeA.id);
    });

    expect(
      await screen.findByText(dictionary.form.reviseTitle)
    ).toBeInTheDocument();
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

    const rowA = (await findRowByName("پیتزا مارگاریتا"))!;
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

    const rowA = (await findRowByName("پیتزا مارگاریتا"))!;
    const rowB = screen.getByText("لازانیا").closest("tr")!;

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

    const rowA = (await findRowByName("پیتزا مارگاریتا"))!;

    fireEvent.click(
      within(rowA).getByRole("button", { name: list.rowMenu.label })
    );

    expect(rowA).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
