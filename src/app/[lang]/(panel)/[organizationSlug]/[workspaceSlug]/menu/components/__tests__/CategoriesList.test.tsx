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
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";
import { Toaster } from "@/components/ui/sonner";

import menuFa from "@/internalization/dictionaries/menu/fa.json";

vi.mock("../../services/catalog-category-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-category-service")
    >();

  return {
    ...actual,
    getCategories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    archiveCategory: vi.fn(),
    reorderCategories: vi.fn(),
  };
});

import {
  getCategories,
  archiveCategory,
} from "../../services/catalog-category-service";
import type {
  GetCategoriesResponse,
  GetCategoriesErrorStatus,
} from "../../services/catalog-category-service";
import { CategoriesList } from "../CategoriesList";

const dictionary = menuFa.categories;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testCategoryA = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "پیش‌غذا",
  description: null,
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testCategoryB = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "نوشیدنی",
  description: "نوشیدنی‌های گرم و سرد",
  position: 1,
  isActive: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const response: GetCategoriesResponse = {
  categories: [testCategoryA, testCategoryB],
};

vi.mocked(archiveCategory).mockResolvedValue({
  category: { ...testCategoryA, isActive: false },
});

type RenderListProps = {
  /** The effective workspace role; `member` holds no catalog grants. */
  workspaceRole?: "admin" | "member";
  /** The categories the engine answers with. */
  data?: GetCategoriesResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the categories query with an axios error of this status. */
  errorStatus?: GetCategoriesErrorStatus | 500;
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
    vi.mocked(getCategories).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getCategories).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getCategories).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <PermissionsContext.Provider value={permissionStubs}>
          <CategoriesList dictionary={dictionary} />
          <Toaster />
        </PermissionsContext.Provider>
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

describe("CategoriesList", () => {
  it("renders every category with its status badge", async () => {
    renderList();

    const activeRow = await findRowByName(testCategoryA.name);
    expect(activeRow).not.toBeNull();
    expect(within(activeRow!).getByText(list.status.active)).toBeInTheDocument();

    const archivedRow = screen.getByText(testCategoryB.name).closest("tr");
    expect(archivedRow).not.toBeNull();
    expect(
      within(archivedRow!).getByText(list.status.archived)
    ).toBeInTheDocument();
  });

  it("refetches the categories through the reload button", async () => {
    renderList();

    await findRowByName(testCategoryA.name);
    expect(getCategories).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: list.reload }));

    await waitFor(() => {
      expect(getCategories).toHaveBeenCalledTimes(2);
    });
  });

  it("hides and shows a column through the columns manager", async () => {
    renderList();

    await findRowByName(testCategoryA.name);

    const tableElement = screen.getByRole("table");

    expect(
      within(tableElement).getByText(list.columns.name)
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: list.columnsManager.label })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: list.columns.name })
    );

    // The menu stays open; the header and the name cell disappear together.
    expect(
      within(tableElement).queryByText(testCategoryA.name)
    ).toBeNull();
    expect(
      within(tableElement).queryByText(list.columns.name)
    ).toBeNull();

    fireEvent.click(
      screen.getByRole("menuitemcheckbox", { name: list.columns.name })
    );

    expect(
      within(tableElement).getByText(testCategoryA.name)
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

  it("shows the empty message when the workspace has no categories", async () => {
    renderList({ data: { categories: [] } });

    await screen.findByText(list.empty);
  });

  it("shows the filtered empty message when no category matches the search", async () => {
    renderList();

    await findRowByName(testCategoryA.name);

    const search = screen.getByLabelText(list.search.label) as HTMLInputElement;
    fireEvent.change(search, { target: { value: "دسری" } });

    await screen.findByText(list.emptyFiltered);
  });

  it("hides the create button without the catalog create grant", () => {
    renderList({ workspaceRole: "member" });

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).toBeNull();
  });

  it("archives a category after confirmation", async () => {
    renderList();

    await findRowByName(testCategoryA.name);

    const activeRow = screen.getByText(testCategoryA.name).closest("tr")!;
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
      expect(archiveCategory).toHaveBeenCalledWith(testCategoryA.id);
    });
  });
});
