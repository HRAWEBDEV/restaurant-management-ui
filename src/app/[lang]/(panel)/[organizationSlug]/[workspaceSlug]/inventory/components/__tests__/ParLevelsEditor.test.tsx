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
import { Toaster } from "@/components/ui/sonner";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { DirectionProvider } from "@/components/ui/direction";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock("../../services/inventory-stock-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-stock-service")
    >();

  return {
    ...actual,
    getStock: vi.fn(),
  };
});

vi.mock("../../services/inventory-par-level-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-par-level-service")
    >();

  return {
    ...actual,
    replaceParLevels: vi.fn(),
  };
});

import { getStock } from "../../services/inventory-stock-service";
import { replaceParLevels } from "../../services/inventory-par-level-service";
import type {
  GetStockResponse,
} from "../../services/inventory-stock-service";
import { ParLevelsEditor } from "../ParLevelsEditor";

const dictionary = inventoryFa.parLevels;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testRowA = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "آرد گندم",
  baseUnit: "gram" as const,
  costPerBaseUnit: 50000,
  supplierId: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  onHand: 1250.5,
  parQuantity: 2000,
  reorderThreshold: 500,
};

const testRowB = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "شکر",
  baseUnit: "gram" as const,
  costPerBaseUnit: 30000,
  supplierId: null,
  isActive: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  onHand: 0,
  parQuantity: null,
  reorderThreshold: null,
};

const response: GetStockResponse = {
  stock: [testRowA, testRowB],
};

type RenderEditorProps = {
  /** The stock rows the engine answers with. */
  data?: GetStockResponse;
  /** Reject the save mutation with an axios error of this status. */
  saveErrorStatus?: 400 | 403 | 404;
  /** The active workspace role — `member` disables the editor. */
  workspaceRole?: "admin" | "member";
};

function renderEditor({
  data = response,
  saveErrorStatus,
  workspaceRole = "admin",
}: RenderEditorProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  vi.mocked(getStock).mockResolvedValue(data);

  if (saveErrorStatus) {
    vi.mocked(replaceParLevels).mockRejectedValue(
      Object.assign(new Error(String(saveErrorStatus)), {
        isAxiosError: true,
        response: { status: saveErrorStatus },
      })
    );
  } else {
    vi.mocked(replaceParLevels).mockResolvedValue({
      levels: [
        {
          id: "d1",
          workspaceId,
          ingredientId: testRowA.id,
          parQuantity: 2000,
          reorderThreshold: 500,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-03T00:00:00.000Z",
        },
      ],
    });
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <ParLevelsEditor dictionary={dictionary} />
          </PermissionsContext.Provider>
        </DirectionProvider>
      </LocaleProvider>
      <Toaster />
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

describe("ParLevelsEditor", () => {
  it("renders every row with its baseline values, unit and locale digits", async () => {
    renderEditor();

    const rowA = await findRowByName("آرد گندم");
    const parInput = within(rowA).getByLabelText(
      `${dictionary.columns.parQuantity} — آرد گندم`
    );
    const thresholdInput = within(rowA).getByLabelText(
      `${dictionary.columns.reorderThreshold} — آرد گندم`
    );

    expect(parInput).toHaveValue("2000");
    expect(thresholdInput).toHaveValue("500");
    expect(within(rowA).getByText(dictionary.units.gram)).toBeInTheDocument();
    // fa digits with up to 4 fraction digits: 1250.5 → "۱٬۲۵۰٫۵".
    expect(within(rowA).getByText("۱٬۲۵۰٫۵")).toBeInTheDocument();

    const rowB = await findRowByName("شکر");
    expect(
      within(rowB).getByLabelText(
        `${dictionary.columns.parQuantity} — شکر`
      )
    ).toHaveValue("");
    expect(within(rowB).getByText(dictionary.archived)).toBeInTheDocument();
  });

  it("keeps the save button disabled until a row changes and sends the full state", async () => {
    renderEditor();

    const saveButton = await screen.findByRole("button", {
      name: dictionary.footer.save,
    });
    expect(saveButton).toBeDisabled();

    const rowB = await findRowByName("شکر");
    fireEvent.change(
      within(rowB).getByLabelText(`${dictionary.columns.parQuantity} — شکر`),
      { target: { value: "100" } }
    );
    fireEvent.change(
      within(rowB).getByLabelText(
        `${dictionary.columns.reorderThreshold} — شکر`
      ),
      { target: { value: "50" } }
    );

    await waitFor(() => {
      expect(saveButton).toBeEnabled();
    });
    expect(screen.getByText(/1 تغییر ذخیره‌نشده/)).toBeInTheDocument();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(replaceParLevels).toHaveBeenCalledWith({
        // The whole state: the edited row B level and the unchanged row A
        // level (absent rows are deleted by the engine).
        levels: [
          {
            ingredientId: testRowA.id,
            parQuantity: 2000,
            reorderThreshold: 500,
          },
          {
            ingredientId: testRowB.id,
            parQuantity: 100,
            reorderThreshold: 50,
          },
        ],
      });
    });
    await waitFor(() => {
      expect(screen.getByText(dictionary.toasts.saved)).toBeInTheDocument();
    });
  });

  it("refuses to save a partial row and flags it with the localized error", async () => {
    renderEditor();

    const rowB = await findRowByName("شکر");
    fireEvent.change(
      within(rowB).getByLabelText(`${dictionary.columns.parQuantity} — شکر`),
      { target: { value: "100" } }
    );

    const saveButton = await screen.findByRole("button", {
      name: dictionary.footer.save,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      // The partial row flags both of its inputs with the same message.
      expect(
        within(rowB).getAllByText(dictionary.rowError.bothRequired).length
      ).toBeGreaterThan(0);
    });
    expect(replaceParLevels).not.toHaveBeenCalled();
  });

  it("refuses to save an invalid quantity and flags the input", async () => {
    renderEditor();

    const rowA = await findRowByName("آرد گندم");
    fireEvent.change(
      within(rowA).getByLabelText(`${dictionary.columns.parQuantity} — آرد گندم`),
      { target: { value: "abc" } }
    );

    const saveButton = await screen.findByRole("button", {
      name: dictionary.footer.save,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(
        within(rowA).getByText(dictionary.rowError.invalidQuantity)
      ).toBeInTheDocument();
    });
    expect(replaceParLevels).not.toHaveBeenCalled();
  });

  it("warns before saving a removal and sends the reduced state on confirm", async () => {
    renderEditor();

    const rowA = await findRowByName("آرد گندم");
    fireEvent.change(
      within(rowA).getByLabelText(`${dictionary.columns.parQuantity} — آرد گندم`),
      { target: { value: "" } }
    );
    fireEvent.change(
      within(rowA).getByLabelText(
        `${dictionary.columns.reorderThreshold} — آرد گندم`
      ),
      { target: { value: "" } }
    );

    const saveButton = await screen.findByRole("button", {
      name: dictionary.footer.save,
    });
    expect(screen.getByText(/1 سطح حذف می‌شود/)).toBeInTheDocument();
    fireEvent.click(saveButton);

    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(/1 سطح استانداردِ مقداردار حذف می‌شود/)
    ).toBeInTheDocument();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: dictionary.removalDialog.confirm,
      })
    );

    await waitFor(() => {
      expect(replaceParLevels).toHaveBeenCalledWith({
        // Row A's level is dropped; row B never had one.
        levels: [],
      });
    });
    // The saved toast is asserted by the full-state save test above.
  });

  it("shows the not-found toast when the save hits a 404", async () => {
    renderEditor({ saveErrorStatus: 404 });

    const rowB = await findRowByName("شکر");
    fireEvent.change(
      within(rowB).getByLabelText(`${dictionary.columns.parQuantity} — شکر`),
      { target: { value: "100" } }
    );
    fireEvent.change(
      within(rowB).getByLabelText(
        `${dictionary.columns.reorderThreshold} — شکر`
      ),
      { target: { value: "50" } }
    );

    const saveButton = await screen.findByRole("button", {
      name: dictionary.footer.save,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.notFound)
      ).toBeInTheDocument();
    });
  });

  it("renders a read-only editor for members without the save bar", async () => {
    renderEditor({ workspaceRole: "member" });

    const rowA = await findRowByName("آرد گندم");
    expect(
      within(rowA).getByLabelText(
        `${dictionary.columns.parQuantity} — آرد گندم`
      )
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: dictionary.footer.save })
    ).not.toBeInTheDocument();
  });

  it("offers per-row par-level history buttons", async () => {
    renderEditor();

    const rowA = await findRowByName("آرد گندم");
    expect(
      within(rowA).getByLabelText(
        dictionary.history.open.replace("{entity}", "آرد گندم")
      )
    ).toBeInTheDocument();
  });

  it("renders resize handles only on the resizable columns", async () => {
    renderEditor();

    await findRowByName("آرد گندم");

    // name, unit, onHand, parQuantity and reorderThreshold are resizable;
    // the fixed-width history column is not.
    const separators = screen.getAllByRole("separator");

    expect(separators).toHaveLength(5);
    expect(
      screen.queryByRole("separator", {
        name: dictionary.resizeColumn.replace(
          "{column}",
          dictionary.columns.history
        ),
      })
    ).toBeNull();
  });

  it("resizes a column with the keyboard and resets it on double click", async () => {
    renderEditor();

    await findRowByName("آرد گندم");

    const handle = screen.getByRole("separator", {
      name: dictionary.resizeColumn.replace(
        "{column}",
        dictionary.columns.name
      ),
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

  it("pins history to the end and offers no pin control on it", async () => {
    renderEditor();

    const rowA = await findRowByName("آرد گندم");

    const historyHead = screen
      .getByText(dictionary.columns.history)
      .closest("th")!;

    // The end region holds only history, so its logical end offset is 0.
    expect(historyHead.classList.contains("sticky")).toBe(true);
    expect(historyHead.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    const historyCell = rowA.querySelector("td:last-child")!;
    expect(historyCell.classList.contains("sticky")).toBe(true);
    expect(historyCell.getAttribute("style")).toContain(
      "inset-inline-end: 0px"
    );

    // Exactly the five data columns offer the pin control.
    expect(
      screen.getAllByRole("button", { name: /سنجاق کردن ستون/ })
    ).toHaveLength(5);
    expect(
      screen.queryByRole("button", {
        name: dictionary.pinColumn.replace(
          "{column}",
          dictionary.columns.history
        ),
      })
    ).toBeNull();
  });

  it("pins a column to the start and unpins it again", async () => {
    renderEditor();

    await findRowByName("آرد گندم");

    const headerRow = screen
      .getByText(dictionary.columns.name)
      .closest("tr")!;

    // Initial order: name, ...
    expect(
      within(headerRow.children[0] as HTMLElement).getByText(
        dictionary.columns.name
      )
    ).toBeInTheDocument();

    const pinLabel = dictionary.pinColumn.replace(
      "{column}",
      dictionary.columns.unit
    );
    fireEvent.click(screen.getByRole("button", { name: pinLabel }));
    fireEvent.click(await screen.findByText(dictionary.pinToStart));

    // Unit now leads the header (pin-ordered) and its head sticks at the
    // region start.
    const unitHead = screen
      .getByText(dictionary.columns.unit)
      .closest("th")!;
    expect(headerRow.children[0]).toBe(unitHead);
    expect(unitHead.classList.contains("sticky")).toBe(true);
    expect(unitHead.getAttribute("style")).toContain(
      "inset-inline-start: 0px"
    );

    // Row cells follow the same pin-ordered model.
    const row = screen.getByText("آرد گندم").closest("tr")!;
    expect(
      within(row.children[0] as HTMLElement).getByText(dictionary.units.gram)
    ).toBeInTheDocument();

    // The pin menu now offers the unpin action.
    fireEvent.click(screen.getByRole("button", { name: pinLabel }));
    fireEvent.click(await screen.findByText(dictionary.unpin));

    // Unpinning restores the natural order, where name leads again.
    expect(
      within(headerRow.children[0] as HTMLElement).getByText(
        dictionary.columns.name
      )
    ).toBeInTheDocument();
  });
});
