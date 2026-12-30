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
import { DictionaryProvider } from "@/services/DictionaryProvider";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock(
  "../../services/inventory-purchase-order-service",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../services/inventory-purchase-order-service")
      >();

    return {
      ...actual,
      getPurchaseOrders: vi.fn(),
      sendPurchaseOrder: vi.fn(),
      cancelPurchaseOrder: vi.fn(),
      getPurchaseOrder: vi.fn(),
      updatePurchaseOrder: vi.fn(),
    };
  }
);

vi.mock("../../services/inventory-ingredient-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-ingredient-service")
    >();

  return {
    ...actual,
    getIngredients: vi.fn(),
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

vi.mock(
  "../../services/inventory-conversion-service",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../services/inventory-conversion-service")
      >();

    return {
      ...actual,
      getConversions: vi.fn(),
    };
  }
);

import {
  getPurchaseOrders,
  sendPurchaseOrder,
  cancelPurchaseOrder,
  getPurchaseOrder,
  updatePurchaseOrder,
} from "../../services/inventory-purchase-order-service";
import { getIngredients } from "../../services/inventory-ingredient-service";
import { getSuppliers } from "../../services/inventory-supplier-service";
import { getConversions } from "../../services/inventory-conversion-service";
import type {
  GetPurchaseOrdersErrorStatus,
  GetPurchaseOrdersQuery,
  GetPurchaseOrdersResponse,
} from "../../services/inventory-purchase-order-service";
import { PurchaseOrdersList } from "../PurchaseOrdersList";

const dictionary = inventoryFa.purchaseOrders;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const supplierId = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const otherSupplierId = "8d0f7788-8536-51ef-a18c-f18e02a01bf8";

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

const testOrderDraft = {
  id: "5e6b1f0e-3a1d-4c2b-9f8a-7d6c5b4a3f2e",
  workspaceId,
  supplierId,
  status: "draft" as const,
  expectedAt: "2026-02-01T00:00:00.000Z",
  receivedAt: null as string | null,
  reference: "PO-101",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  supplierName: "خواربار مرکزی",
};

const testOrderSent = {
  ...testOrderDraft,
  id: "6f7c2a1f-4b2e-5d3c-8a7b-6c5d4e3f2a1b",
  status: "sent" as const,
  reference: null as string | null,
  supplierName: "آب‌میوه جنوب",
};

const testIngredientId = "9a1b8888-9647-62f0-b29d-a29f13b12ca9";

const testOrderDraftLine = {
  id: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  purchaseOrderId: testOrderDraft.id,
  ingredientId: testIngredientId,
  quantity: 5,
  unit: "گرم",
  unitCost: 1000,
  receivedQuantity: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const response: GetPurchaseOrdersResponse = {
  purchaseOrders: [testOrderDraft, testOrderSent],
  total: 2,
};

type RenderListProps = {
  /** The effective workspace role; `member` holds no inventory grants. */
  workspaceRole?: "admin" | "member";
  /** The orders the engine answers with. */
  data?: GetPurchaseOrdersResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the orders query with an axios error of this status. */
  errorStatus?: GetPurchaseOrdersErrorStatus | 500;
  /**
   * Debounce for the server-side supplier-name search; `0` flushes on the
   * next tick so tests can assert the applied query deterministically.
   */
  searchDebounceMs?: number;
};

function renderList({
  workspaceRole = "admin",
  data = response,
  pending = false,
  errorStatus,
  searchDebounceMs,
}: RenderListProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  if (pending) {
    vi.mocked(getPurchaseOrders).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getPurchaseOrders).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getPurchaseOrders).mockResolvedValue(data);
  }

  vi.mocked(getSuppliers).mockResolvedValue({
    suppliers: [
      { id: supplierId, name: "خواربار مرکزی", isActive: true },
      { id: otherSupplierId, name: "آب‌میوه جنوب", isActive: true },
    ],
  } as never);

  vi.mocked(getConversions).mockResolvedValue({ conversions: [] } as never);

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <DictionaryProvider
      activity={activityFa}
      meta={metaFa}
      shared={sharedFa}
      settings={settingsFa}
      shortcuts={shortcutsFa}
    >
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
                <PurchaseOrdersList
                  dictionary={dictionary}
                  baseUnitLabels={inventoryFa.stock.units}
                  searchDebounceMs={searchDebounceMs}
                />
                <Toaster />
              </PermissionsContext.Provider>
            </ActiveWorkspaceContext.Provider>
          </DirectionProvider>
        </LocaleProvider>
      </QueryClientProvider>
    </DictionaryProvider>
  );

  return { view, queryClient };
}

async function findRowByName(name: string) {
  await screen.findByText(name);

  return screen.getByText(name).closest("tr");
}

async function openRowMenu(name: string) {
  const row = await findRowByName(name);

  fireEvent.click(
    within(row!).getByRole("button", { name: list.rowMenu.label })
  );

  return row;
}

/** The query the list last sent to the engine. */
function lastOrdersQuery(): GetPurchaseOrdersQuery {
  return vi.mocked(getPurchaseOrders).mock.calls.at(-1)![0];
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PurchaseOrdersList", () => {
  it("renders every order with its status badge and reference", async () => {    renderList();

    const rowA = await findRowByName("خواربار مرکزی");
    const rowB = await findRowByName("آب‌میوه جنوب");

    expect(within(rowA!).getByText(list.status.draft)).toBeInTheDocument();
    expect(within(rowA!).getByText("PO-101")).toBeInTheDocument();
    expect(within(rowB!).getByText(list.status.sent)).toBeInTheDocument();
    // The optional reference renders its dash placeholder when empty.
    expect(within(rowB!).getAllByText(list.noReference).length).toBeGreaterThan(0);
  });

  it("paginates through the engine's limit/offset and shows the window", async () => {
    renderList({ data: { purchaseOrders: [testOrderDraft], total: 55 } });

    await findRowByName("خواربار مرکزی");

    // The header badge shows the unpaginated match count.
    expect(screen.getByText("55")).toBeInTheDocument();
    expect(screen.getByText(list.pagination.showing
      .replace("{from}", "1")
      .replace("{to}", "1")
      .replace("{total}", "55"))).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: list.pagination.next })
    );

    await waitFor(() => {
      expect(lastOrdersQuery().offset).toBe(50);
    });
    expect(lastOrdersQuery().limit).toBe(50);
  });

  it("applies the debounced supplier-name search as a server filter", async () => {
    renderList({ searchDebounceMs: 0 });

    await findRowByName("خواربار مرکزی");

    // The engine answers with no matches once `supplierName` is applied.
    vi.mocked(getPurchaseOrders).mockImplementation((query) =>
      query?.supplierName
        ? Promise.resolve({ purchaseOrders: [], total: 0 })
        : Promise.resolve(response)
    );

    fireEvent.change(screen.getByLabelText(list.search.label), {
      target: { value: "خواربار" },
    });

    await screen.findByText(list.emptyFiltered);

    expect(lastOrdersQuery().supplierName).toBe("خواربار");
    expect(lastOrdersQuery().offset).toBe(0);
  });

  it("keeps the search disabled and shows the loading bar while pending", () => {
    renderList({ pending: true });

    expect(
      screen.getByRole("progressbar", { name: dictionary.loading })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(list.search.label)).toBeDisabled();
  });

  it("shows the empty message when no order exists", async () => {
    renderList({ data: { purchaseOrders: [], total: 0 } });

    expect(await screen.findByText(list.empty)).toBeInTheDocument();
  });

  it("sends a draft order through the row menu's confirm dialog", async () => {
    vi.mocked(sendPurchaseOrder).mockResolvedValue({
      purchaseOrder: { ...testOrderDraft, status: "sent" },
    });

    renderList();

    await openRowMenu("خواربار مرکزی");
    fireEvent.click(await screen.findByText(list.rowMenu.send));

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.confirmDialogs.send.confirm,
      })
    );

    await waitFor(() => {
      expect(sendPurchaseOrder).toHaveBeenCalledWith(testOrderDraft.id);
      expect(screen.getByText(dictionary.toasts.sent)).toBeInTheDocument();
    });
  });

  it("cancels a sent order through the row menu's confirm dialog", async () => {
    vi.mocked(cancelPurchaseOrder).mockResolvedValue({
      purchaseOrder: { ...testOrderSent, status: "cancelled" },
    });

    renderList();

    await openRowMenu("آب‌میوه جنوب");
    fireEvent.click(await screen.findByText(list.rowMenu.cancel));

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.confirmDialogs.cancel.confirm,
      })
    );

    await waitFor(() => {
      expect(cancelPurchaseOrder).toHaveBeenCalledWith(testOrderSent.id);
      expect(
        screen.getByText(dictionary.toasts.cancelled)
      ).toBeInTheDocument();
    });
  });

  it("does not offer edit, send or cancel for a non-draft order", async () => {
    renderList({
      data: {
        purchaseOrders: [
          { ...testOrderDraft, status: "received" as const },
        ],
        total: 1,
      },
    });

    await openRowMenu("خواربار مرکزی");

    expect(await screen.findByText(list.rowMenu.view)).toBeInTheDocument();
    expect(screen.queryByText(list.rowMenu.edit)).not.toBeInTheDocument();
    expect(screen.queryByText(list.rowMenu.cancel)).not.toBeInTheDocument();
    expect(screen.queryByText(list.rowMenu.send)).not.toBeInTheDocument();
  });

  it("maps a 409 transition to the conflict toast", async () => {
    vi.mocked(sendPurchaseOrder).mockRejectedValue(
      Object.assign(new Error("409"), {
        isAxiosError: true,
        response: { status: 409 },
      })
    );

    renderList();

    await openRowMenu("خواربار مرکزی");
    fireEvent.click(await screen.findByText(list.rowMenu.send));

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.confirmDialogs.send.confirm,
      })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.conflict)
      ).toBeInTheDocument();
    });
  });

  it("opens the locked view dialog from the row menu's view entry", async () => {
    vi.mocked(getPurchaseOrder).mockResolvedValue({
      purchaseOrder: {
        ...testOrderDraft,
        lines: [testOrderDraftLine],
      },
    });
    vi.mocked(getIngredients).mockResolvedValue({ ingredients: [] });

    renderList();

    await openRowMenu("خواربار مرکزی");
    fireEvent.click(await screen.findByText(list.rowMenu.view));

    expect(await screen.findByText(dictionary.detail.loading)).toBeInTheDocument();

    await waitFor(() => {
      expect(getPurchaseOrder).toHaveBeenCalledWith(testOrderDraft.id);
    });

    // The status lives in the Alert box, never in the header.
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => {
      expect(within(dialog).getAllByText(list.status.draft).length).toBe(1);
    });
    // The locked form carries the create shape: the reference input is
    // disabled and there is no submit button.
    expect(
      screen.getByLabelText(dictionary.form.reference.label)
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: dictionary.form.submitLabel })
    ).not.toBeInTheDocument();
  });

  it("opens the edit dialog for a draft and submits the update PATCH", async () => {
    vi.mocked(getPurchaseOrder).mockResolvedValue({
      purchaseOrder: {
        ...testOrderDraft,
        lines: [testOrderDraftLine],
      },
    });
    vi.mocked(getIngredients).mockResolvedValue({ ingredients: [] });
    vi.mocked(updatePurchaseOrder).mockResolvedValue({
      purchaseOrder: {
        ...testOrderDraft,
        lines: [testOrderDraftLine],
        reference: "PO-102",
      },
    });

    renderList();

    await openRowMenu("خواربار مرکزی");
    fireEvent.click(await screen.findByText(list.rowMenu.edit));

    expect(await screen.findByText(dictionary.form.editTitle)).toBeInTheDocument();

    const reference = await screen.findByLabelText(
      dictionary.form.reference.label
    );
    expect(reference).toHaveValue("PO-101");
    expect(reference).toBeEnabled();

    fireEvent.change(reference, { target: { value: "PO-102" } });
    fireEvent.submit(
      screen.getByRole("button", { name: dictionary.form.submitEditLabel })
        .closest("form")!
    );

    await waitFor(() => {
      // The expected date round-trips through local time, so only assert
      // that it travels as an ISO instant (the fixture's stored value may
      // sit at a different UTC midnight depending on the test timezone).
      expect(updatePurchaseOrder).toHaveBeenCalledWith(
        testOrderDraft.id,
        expect.objectContaining({
          supplierId: testOrderDraft.supplierId,
          reference: "PO-102",
          lines: [
            {
              ingredientId: testIngredientId,
              quantity: 5,
              unit: "گرم",
              unitCost: 1000,
            },
          ],
        })
      );
      expect(
        screen.getByText(dictionary.toasts.updated)
      ).toBeInTheDocument();
    });
    expect(
      typeof vi.mocked(updatePurchaseOrder).mock.calls.at(-1)?.[1].expectedAt
    ).toBe("string");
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

    const rowA = (await findRowByName("خواربار مرکزی"))!;
    expect(rowA).toHaveAttribute("aria-selected", "false");

    fireEvent.click(rowA);
    expect(rowA).toHaveAttribute("aria-selected", "true");

    fireEvent.click(rowA);
    expect(rowA).toHaveAttribute("aria-selected", "false");
  });

  it("does not toggle selection when the row menu opens", async () => {
    renderList();

    const rowA = await openRowMenu("خواربار مرکزی");

    expect(rowA).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
