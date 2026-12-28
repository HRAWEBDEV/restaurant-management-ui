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
    await importOriginal<typeof import("../../services/floor-service")>();

  return {
    ...actual,
    getSections: vi.fn(),
    deleteSection: vi.fn(),
    restoreSection: vi.fn(),
    reorderSections: vi.fn(),
  };
});

import {
  getSections,
  deleteSection,
  restoreSection,
} from "../../services/floor-service";
import type {
  GetSectionsResponse,
  GetSectionsErrorStatus,
} from "../../services/floor-service";
import { SectionsList } from "../SectionsList";

const dictionary = floorFa.sections;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testSectionA = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "سالن اصلی",
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testSectionB = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "تراس",
  position: 1,
  isActive: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const response: GetSectionsResponse = {
  sections: [testSectionA, testSectionB],
};

vi.mocked(deleteSection).mockResolvedValue({
  section: { ...testSectionA, isActive: false },
});

vi.mocked(restoreSection).mockResolvedValue({
  section: { ...testSectionB, isActive: true },
});

type RenderListProps = {
  /** The effective workspace role; `member` holds no floor grants. */
  workspaceRole?: "admin" | "member";
  /** The sections the engine answers with. */
  data?: GetSectionsResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the sections query with an axios error of this status. */
  errorStatus?: GetSectionsErrorStatus | 500;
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
    vi.mocked(getSections).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getSections).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getSections).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <SectionsList dictionary={dictionary} />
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

  return screen.getByText(name).closest("tr")!;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SectionsList", () => {
  it("renders every section with its status badge", async () => {
    renderList();

    const activeRow = await findRowByName(testSectionA.name);
    expect(activeRow).not.toBeNull();
    expect(within(activeRow!).getByText(list.status.active)).toBeInTheDocument();

    const archivedRow = screen.getByText(testSectionB.name).closest("tr");
    expect(archivedRow).not.toBeNull();
    expect(
      within(archivedRow!).getByText(list.status.archived)
    ).toBeInTheDocument();
  });

  it("renders the sections in position order", async () => {
    renderList({
      data: { sections: [testSectionB, testSectionA] },
    });

    await screen.findByText(testSectionA.name);

    const names = screen
      .getAllByText(/سالن اصلی|تراس/)
      .map((element) => element.textContent);

    expect(names).toEqual([testSectionA.name, testSectionB.name]);
  });

  it("refetches the sections through the reload button", async () => {
    renderList();

    await findRowByName(testSectionA.name);
    expect(getSections).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: list.reload }));

    await waitFor(() => {
      expect(getSections).toHaveBeenCalledTimes(2);
    });
  });

  it("hides and shows a column through the columns manager", async () => {
    renderList();

    await findRowByName(testSectionA.name);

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
      within(tableElement).queryByText(testSectionA.name)
    ).toBeNull();
    expect(
      within(tableElement).queryByText(list.columns.name)
    ).toBeNull();

    fireEvent.click(
      screen.getByRole("menuitemcheckbox", { name: list.columns.name })
    );

    expect(
      within(tableElement).getByText(testSectionA.name)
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

  it("shows the empty message when the workspace has no sections", async () => {
    renderList({ data: { sections: [] } });

    await screen.findByText(list.empty);
  });

  it("shows the filtered empty message when no section matches the search", async () => {
    renderList();

    await findRowByName(testSectionA.name);

    const search = screen.getByLabelText(list.search.label) as HTMLInputElement;
    fireEvent.change(search, { target: { value: "دسری" } });

    await screen.findByText(list.emptyFiltered);
  });

  it("hides the create button without the floor create grant", () => {
    renderList({ workspaceRole: "member" });

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).toBeNull();
  });

  it("renders the drag handles only while dragging is possible", async () => {
    renderList();

    await findRowByName(testSectionA.name);

    expect(
      screen.getAllByRole("button", { name: list.dragHandle })
    ).toHaveLength(2);

    // A search filter disables the drag handles for the matching rows too.
    const search = screen.getByLabelText(list.search.label) as HTMLInputElement;
    fireEvent.change(search, { target: { value: "سالن" } });

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: list.dragHandle })
      ).toBeNull();
    });
  });

  it("renders resize handles only on the resizable columns", async () => {
    renderList();

    await findRowByName(testSectionA.name);

    // name, position, status and createdAt are resizable; handle and actions
    // are not.
    const separators = screen.getAllByRole("separator");

    expect(separators).toHaveLength(4);
    expect(
      screen.queryByRole("separator", {
        name: list.resizeColumn.replace("{column}", list.columns.actions),
      })
    ).toBeNull();
  });

  it("pins actions to the end and offers no pin control on handle/actions", async () => {
    renderList();

    await findRowByName(testSectionA.name);

    const actionsHead = screen.getByText(list.columns.actions).closest("th")!;

    // The end region holds only actions, so its logical end offset is 0.
    expect(actionsHead.classList.contains("sticky")).toBe(true);
    expect(actionsHead.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    const actionsCell = screen
      .getByText(testSectionA.name)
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

  it("archives a section after confirmation", async () => {
    renderList();

    await findRowByName(testSectionA.name);

    const activeRow = screen.getByText(testSectionA.name).closest("tr")!;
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
      expect(deleteSection).toHaveBeenCalledWith(testSectionA.id);
    });
  });

  it("offers restore instead of archive on an archived section", async () => {
    renderList();

    await findRowByName(testSectionA.name);

    const archivedRow = screen.getByText(testSectionB.name).closest("tr")!;

    // Archived rows swap the archive action for restore.
    fireEvent.click(
      within(archivedRow).getByRole("button", { name: list.rowMenu.label })
    );

    expect(screen.queryByText(list.rowMenu.archive)).toBeNull();

    fireEvent.click(await screen.findByText(list.rowMenu.restore));

    await waitFor(() => {
      expect(restoreSection).toHaveBeenCalledWith(testSectionB.id);
    });
    expect(deleteSection).not.toHaveBeenCalled();
  });

  it("selects and deselects a row when the row is clicked", async () => {
    renderList();

    const activeRow = await findRowByName(testSectionA.name);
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

    const activeRow = await findRowByName(testSectionA.name);
    const archivedRow = screen.getByText(testSectionB.name).closest("tr")!;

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

    const activeRow = await findRowByName(testSectionA.name);

    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );

    expect(activeRow).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });

  it("does not toggle selection when the drag handle is clicked", async () => {
    renderList();

    const activeRow = await findRowByName(testSectionA.name);

    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.dragHandle })
    );

    expect(activeRow).toHaveAttribute("aria-selected", "false");
  });
});
