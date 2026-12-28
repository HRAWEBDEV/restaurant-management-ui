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

vi.mock("../../services/catalog-modifier-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-modifier-service")
    >();

  return {
    ...actual,
    getModifierGroups: vi.fn(),
    updateModifierGroup: vi.fn(),
    archiveModifierGroup: vi.fn(),
  };
});

import {
  archiveModifierGroup,
  getModifierGroups,
  updateModifierGroup,
} from "../../services/catalog-modifier-service";
import type {
  GetModifierGroupsErrorStatus,
  GetModifierGroupsResponse,
} from "../../services/catalog-modifier-service";
import { ModifierGroupsList } from "../ModifierGroupsList";

const dictionary = menuFa.modifierGroups;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testGroupA = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "سس‌ها",
  minSelects: 1,
  maxSelects: 3,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testGroupB = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "حجم نوشیدنی",
  minSelects: 0,
  maxSelects: null,
  isActive: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const response: GetModifierGroupsResponse = {
  modifierGroups: [testGroupA, testGroupB],
};

vi.mocked(archiveModifierGroup).mockResolvedValue({
  modifierGroup: { ...testGroupA, isActive: false },
});

type RenderListProps = {
  /** The effective workspace role; `member` holds no catalog grants. */
  workspaceRole?: "admin" | "member";
  /** The groups the engine answers with. */
  data?: GetModifierGroupsResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the groups query with an axios error of this status. */
  errorStatus?: GetModifierGroupsErrorStatus | 500;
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
    vi.mocked(getModifierGroups).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getModifierGroups).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getModifierGroups).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <ModifierGroupsList dictionary={dictionary} />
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

describe("ModifierGroupsList", () => {
  it("renders every group with its status badge", async () => {
    renderList();

    const activeRow = await findRowByName(testGroupA.name);
    expect(activeRow).not.toBeNull();
    expect(within(activeRow!).getByText(list.status.active)).toBeInTheDocument();

    const archivedRow = screen.getByText(testGroupB.name).closest("tr");
    expect(archivedRow).not.toBeNull();
    expect(
      within(archivedRow!).getByText(list.status.archived)
    ).toBeInTheDocument();
  });

  it("refetches the groups through the reload button", async () => {
    renderList();

    await findRowByName(testGroupA.name);
    expect(getModifierGroups).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: list.reload }));

    await waitFor(() => {
      expect(getModifierGroups).toHaveBeenCalledTimes(2);
    });
  });

  it("hides and shows a column through the columns manager", async () => {
    renderList();

    await findRowByName(testGroupA.name);

    const tableElement = screen.getByRole("table");
    const rulesLabel = "حداقل ۱ · حداکثر ۳";

    expect(within(tableElement).getByText(rulesLabel)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: list.columnsManager.label })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: list.columns.rules })
    );

    // The menu stays open; the rules column disappears.
    expect(within(tableElement).queryByText(rulesLabel)).toBeNull();

    fireEvent.click(
      screen.getByRole("menuitemcheckbox", { name: list.columns.rules })
    );

    expect(within(tableElement).getByText(rulesLabel)).toBeInTheDocument();
  });

  it("renders resize handles only on the resizable columns", async () => {
    renderList();

    await findRowByName(testGroupA.name);

    // name, rules, status and createdAt are resizable; actions is not.
    const separators = screen.getAllByRole("separator");

    expect(separators).toHaveLength(4);
    expect(
      screen.queryByRole("separator", {
        name: list.resizeColumn.replace("{column}", list.columns.actions),
      })
    ).toBeNull();
  });

  it("resizes a column with the keyboard and resets it on double click", async () => {
    renderList();

    await findRowByName(testGroupA.name);

    const handle = screen.getByRole("separator", {
      name: list.resizeColumn.replace("{column}", list.columns.rules),
    });

    // The fa locale is RTL: the inline-end handle edge is the left border,
    // so ArrowLeft widens and ArrowRight shrinks.
    expect(handle).toHaveAttribute("aria-valuenow", "160");

    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    expect(handle).toHaveAttribute("aria-valuenow", "184");

    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(handle).toHaveAttribute("aria-valuenow", "160");

    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    fireEvent.doubleClick(handle);
    expect(handle).toHaveAttribute("aria-valuenow", "160");
  });

  it("pins actions to the end and offers no pin control on actions", async () => {
    renderList();

    await findRowByName(testGroupA.name);

    const actionsHead = screen.getByText(list.columns.actions).closest("th")!;

    expect(actionsHead.classList.contains("sticky")).toBe(true);
    expect(actionsHead.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    const actionsCell = screen
      .getByText(testGroupA.name)
      .closest("tr")!
      .querySelector("td:last-child")!;
    expect(actionsCell.classList.contains("sticky")).toBe(true);
    expect(actionsCell.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    // Exactly the four text columns offer the pin control.
    expect(
      screen.getAllByRole("button", { name: /سنجاق کردن ستون/ })
    ).toHaveLength(4);
    expect(
      screen.queryByRole("button", {
        name: list.pinColumn.replace("{column}", list.columns.actions),
      })
    ).toBeNull();
  });

  it("pins a column to the start and unpins it again", async () => {
    renderList();

    await findRowByName(testGroupA.name);

    const headerRow = screen.getByText(list.columns.rules).closest("tr")!;

    // Initial order: name, rules, ...
    expect(
      within(headerRow.children[0] as HTMLElement).getByText(list.columns.name)
    ).toBeInTheDocument();

    const pinLabel = list.pinColumn.replace("{column}", list.columns.rules);
    fireEvent.click(screen.getByRole("button", { name: pinLabel }));
    fireEvent.click(await screen.findByText(list.pinToStart));

    // Rules now lead the header and its head sticks at the region start.
    const rulesHead = screen.getByText(list.columns.rules).closest("th")!;
    expect(headerRow.children[0]).toBe(rulesHead);
    expect(rulesHead.classList.contains("sticky")).toBe(true);
    expect(rulesHead.getAttribute("style")).toContain(
      "inset-inline-start: 0px"
    );

    // Row cells follow the same pin-ordered model.
    const row = screen.getByText(testGroupA.name).closest("tr")!;
    expect(
      within(row.children[0] as HTMLElement).getByText("حداقل ۱ · حداکثر ۳")
    ).toBeInTheDocument();

    // The pin menu now offers the unpin action.
    fireEvent.click(screen.getByRole("button", { name: pinLabel }));
    fireEvent.click(await screen.findByText(list.unpin));

    expect(
      within(headerRow.children[1] as HTMLElement).getByText(list.columns.rules)
    ).toBeInTheDocument();
  });

  it("renders the localized selection-rule summary per group", async () => {
    renderList();

    const activeRow = await findRowByName(testGroupA.name);
    expect(
      within(activeRow!).getByText("حداقل ۱ · حداکثر ۳")
    ).toBeInTheDocument();

    const archivedRow = screen.getByText(testGroupB.name).closest("tr");
    expect(
      within(archivedRow!).getByText("بدون حداقل · بدون محدودیت")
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

  it("shows the empty message when the workspace has no groups", async () => {
    renderList({ data: { modifierGroups: [] } });

    await screen.findByText(list.empty);
  });

  it("shows the filtered empty message when no group matches the search", async () => {
    renderList();

    await findRowByName(testGroupA.name);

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

  it("archives a group after confirmation", async () => {
    renderList();

    await findRowByName(testGroupA.name);

    const activeRow = screen.getByText(testGroupA.name).closest("tr")!;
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
      expect(archiveModifierGroup).toHaveBeenCalledWith(testGroupA.id);
    });
  });

  it("restores an archived group through the row menu", async () => {
    renderList();

    await findRowByName(testGroupB.name);

    const archivedRow = screen.getByText(testGroupB.name).closest("tr")!;
    fireEvent.click(
      within(archivedRow).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(await screen.findByText(list.rowMenu.restore));

    await waitFor(() => {
      expect(updateModifierGroup).toHaveBeenCalledWith(testGroupB.id, {
        isActive: true,
      });
    });
  });

  it("selects and deselects a row when the row is clicked", async () => {
    renderList();

    await screen.findByText(testGroupA.name);
    const activeRow = screen.getByText(testGroupA.name).closest("tr")!;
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

    await screen.findByText(testGroupA.name);
    const activeRow = screen.getByText(testGroupA.name).closest("tr")!;
    const archivedRow = screen.getByText(testGroupB.name).closest("tr")!;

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

    await screen.findByText(testGroupA.name);
    const activeRow = screen.getByText(testGroupA.name).closest("tr")!;

    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );

    expect(activeRow).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
