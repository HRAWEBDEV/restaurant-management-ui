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
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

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

vi.mock("@/services/activity-service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/activity-service")>();

  return {
    ...actual,
    getActivity: vi.fn(),
  };
});

import {
  getCategories,
  archiveCategory,
} from "../../services/catalog-category-service";
import { getActivity } from "@/services/activity-service";
import { formatTemplate } from "@/lib/format-template";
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
              <CategoriesList dictionary={dictionary} />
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

  it("renders resize handles only on the resizable columns", async () => {
    renderList();

    await findRowByName(testCategoryA.name);

    // name, status and createdAt are resizable; handle and actions are not.
    const separators = screen.getAllByRole("separator");

    expect(separators).toHaveLength(3);
    expect(
      screen.queryByRole("separator", {
        name: list.resizeColumn.replace("{column}", list.columns.actions),
      })
    ).toBeNull();
  });

  it("resizes a column with the keyboard and resets it on double click", async () => {
    renderList();

    await findRowByName(testCategoryA.name);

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

  it("pins actions to the end and offers no pin control on handle/actions", async () => {
    renderList();

    await findRowByName(testCategoryA.name);

    const actionsHead = screen.getByText(list.columns.actions).closest("th")!;

    // The end region holds only actions, so its logical end offset is 0.
    expect(actionsHead.classList.contains("sticky")).toBe(true);
    expect(actionsHead.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    const actionsCell = screen
      .getByText(testCategoryA.name)
      .closest("tr")!
      .querySelector("td:last-child")!;
    expect(actionsCell.classList.contains("sticky")).toBe(true);
    expect(actionsCell.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    // Exactly the three text columns offer the pin control.
    expect(
      screen.getAllByRole("button", { name: /سنجاق کردن ستون/ })
    ).toHaveLength(3);
    expect(
      screen.queryByRole("button", {
        name: list.pinColumn.replace("{column}", list.columns.actions),
      })
    ).toBeNull();
  });

  it("pins a column to the start and unpins it again", async () => {
    renderList();

    await findRowByName(testCategoryA.name);

    const headerRow = screen.getByText(list.columns.status).closest("tr")!;

    // Initial order: handle, name, ...
    expect(
      within(headerRow.children[1] as HTMLElement).getByText(list.columns.name)
    ).toBeInTheDocument();

    const pinLabel = list.pinColumn.replace("{column}", list.columns.name);
    fireEvent.click(screen.getByRole("button", { name: pinLabel }));
    fireEvent.click(await screen.findByText(list.pinToStart));

    // Name now leads the header (pin-ordered ahead of the handle) and its
    // head sticks at the region start.
    const nameHead = screen.getByText(list.columns.name).closest("th")!;
    expect(headerRow.children[0]).toBe(nameHead);
    expect(nameHead.classList.contains("sticky")).toBe(true);
    expect(nameHead.getAttribute("style")).toContain(
      "inset-inline-start: 0px"
    );

    // Row cells follow the same pin-ordered model.
    const row = screen.getByText(testCategoryA.name).closest("tr")!;
    expect(
      within(row.children[0] as HTMLElement).getByText(testCategoryA.name)
    ).toBeInTheDocument();

    // The pin menu now offers the unpin action.
    fireEvent.click(screen.getByRole("button", { name: pinLabel }));
    fireEvent.click(await screen.findByText(list.unpin));

    expect(
      within(headerRow.children[1] as HTMLElement).getByText(list.columns.name)
    ).toBeInTheDocument();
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

  it("selects and deselects a row when the row is clicked", async () => {
    renderList();

    await screen.findByText(testCategoryA.name);
    const activeRow = screen.getByText(testCategoryA.name).closest("tr")!;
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

    await screen.findByText(testCategoryA.name);
    const activeRow = screen.getByText(testCategoryA.name).closest("tr")!;
    const archivedRow = screen.getByText(testCategoryB.name).closest("tr")!;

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

    await screen.findByText(testCategoryA.name);
    const activeRow = screen.getByText(testCategoryA.name).closest("tr")!;

    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );

    expect(activeRow).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });

  it("does not toggle selection when the drag handle is clicked", async () => {
    renderList();

    await screen.findByText(testCategoryA.name);
    const activeRow = screen.getByText(testCategoryA.name).closest("tr")!;

    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.dragHandle })
    );

    expect(activeRow).toHaveAttribute("aria-selected", "false");
  });

  it("opens the category history from the row menu", async () => {
    vi.mocked(getActivity).mockResolvedValue({ activity: [] });

    renderList();

    await screen.findByText(testCategoryA.name);
    const activeRow = screen.getByText(testCategoryA.name).closest("tr")!;

    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );
    fireEvent.click(await screen.findByRole("menuitem", { name: activityFa.open }));

    // The stacked history dialog titles with the entity noun and queries the
    // category's own feed.
    expect(
      await screen.findByRole("dialog", {
        name: formatTemplate(activityFa.title, {
          entity: dictionary.history.entityLabel,
        }),
      })
    ).toBeInTheDocument();
    expect(getActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: "catalog_category",
        entityId: testCategoryA.id,
      })
    );
  });

  it("renders no row actions when the role holds no grants", async () => {
    renderList({ workspaceRole: "member" });

    await screen.findByText(testCategoryA.name);
    const activeRow = screen.getByText(testCategoryA.name).closest("tr")!;

    // The permissions stub gives `member` no workspace grants, so the whole
    // menu is gone.
    expect(
      within(activeRow).queryByRole("button", { name: list.rowMenu.label })
    ).not.toBeInTheDocument();
  });
});
