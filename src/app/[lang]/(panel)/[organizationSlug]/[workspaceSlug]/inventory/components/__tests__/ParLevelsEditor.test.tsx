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
      within(dialog).getByText(/1 سطح پارِ مقداردار حذف می‌شود/)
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
});
