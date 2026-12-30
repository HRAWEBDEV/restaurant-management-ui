import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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
      getPurchaseOrder: vi.fn(),
      sendPurchaseOrder: vi.fn(),
      closePurchaseOrder: vi.fn(),
      cancelPurchaseOrder: vi.fn(),
      receivePurchaseOrder: vi.fn(),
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

vi.mock("../../services/inventory-stock-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-stock-service")
    >();

  return {
    ...actual,
    getIngredientStock: vi.fn(),
  };
});

import {
  getPurchaseOrder,
  sendPurchaseOrder,
  closePurchaseOrder,
  cancelPurchaseOrder,
  receivePurchaseOrder,
} from "../../services/inventory-purchase-order-service";
import type {
  GetPurchaseOrderResponse,
} from "../../services/inventory-purchase-order-service";
import type {
  PurchaseOrderSummary,
} from "../../schemas/inventory-purchase-order-schema";
import { getIngredients } from "../../services/inventory-ingredient-service";
import type { GetIngredientsResponse } from "../../services/inventory-ingredient-service";
import { getIngredientStock } from "../../services/inventory-stock-service";
import { PurchaseOrderDialog } from "../PurchaseOrderDialog";

const dictionary = inventoryFa.purchaseOrders;
const detailDictionary = dictionary.detail;
const listDictionary = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const ingredientId = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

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

function makeSummary(
  overrides: Partial<PurchaseOrderSummary>
): PurchaseOrderSummary {
  return {
    id: "5e6b1f0e-3a1d-4c2b-9f8a-7d6c5b4a3f2e",
    workspaceId,
    supplierId: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    status: "draft",
    expectedAt: null as string | null,
    receivedAt: null as string | null,
    reference: "PO-101",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    supplierName: "خواربار مرکزی",
    ...overrides,
  };
}

const testOrder = makeSummary({});

const testDetail: GetPurchaseOrderResponse = {
  purchaseOrder: {
    ...testOrder,
    lines: [
      {
        id: "8d1d1b9a-2c3e-4f5a-8b7c-6d5e4f3a2b1c",
        purchaseOrderId: testOrder.id,
        ingredientId,
        quantity: 100,
        unit: "گرم",
        unitCost: 50000,
        receivedQuantity: 40,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  },
};

/** A by-id read whose status matches the summary the dialog opened with. */
function makeDetail(order: PurchaseOrderSummary): GetPurchaseOrderResponse {
  return {
    purchaseOrder: {
      ...testDetail.purchaseOrder!,
      ...order,
      lines: testDetail.purchaseOrder!.lines.map((line) => ({
        ...line,
        purchaseOrderId: order.id,
      })),
    },
  };
}

const ingredientsResponse: GetIngredientsResponse = {
  ingredients: [
    {
      id: ingredientId,
      workspaceId,
      name: "آرد گندم",
      baseUnit: "gram" as const,
      costPerBaseUnit: 50000,
      supplierId: null as string | null,
      isActive: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
};

type RenderDialogProps = {
  workspaceRole?: "admin" | "member";
  /** create | edit | view. */
  mode?: "create" | "edit" | "view";
  /** The summary the dialog was opened with (edit/view). */
  order?: PurchaseOrderSummary;
  /** What the by-id read answers with. */
  detail?: GetPurchaseOrderResponse | null;
};

function renderDialog({
  workspaceRole = "admin",
  mode = "view",
  order = testOrder,
  detail = makeDetail(order),
}: RenderDialogProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  if (detail === null) {
    vi.mocked(getPurchaseOrder).mockResolvedValue({ purchaseOrder: null });
  } else {
    vi.mocked(getPurchaseOrder).mockResolvedValue(detail);
  }

  vi.mocked(getIngredients).mockResolvedValue(ingredientsResponse);
  vi.mocked(sendPurchaseOrder).mockResolvedValue({
    purchaseOrder: makeSummary({ status: "sent" }),
  });
  vi.mocked(closePurchaseOrder).mockResolvedValue({
    purchaseOrder: makeSummary({ status: "closed" }),
  });
  vi.mocked(cancelPurchaseOrder).mockResolvedValue({
    purchaseOrder: makeSummary({ status: "cancelled" }),
  });
  vi.mocked(receivePurchaseOrder).mockResolvedValue({
    purchaseOrder: {
      ...makeSummary({ status: "received" }),
      lines: testDetail.purchaseOrder!.lines,
    },
  });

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
              <PermissionsContext.Provider
                value={createPermissionsContextValue({ workspaceRole })}
              >
                <PurchaseOrderDialog
                  open
                  onOpenChange={vi.fn()}
                  mode={mode}
                  purchaseOrder={order}
                  dictionary={dictionary}
                  baseUnitLabels={inventoryFa.stock.units}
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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PurchaseOrderDialog", () => {
  it("keeps the header a title only and shows the status in the Alert box", async () => {
    renderDialog();

    expect(
      screen.getByText(`${detailDictionary.title} — ${testOrder.supplierName}`)
    ).toBeInTheDocument();

    const dialog = screen.getByRole("dialog");

    // The status badge renders once — inside the Alert box, never in the
    // header — and the activity (history) icon sits in the Alert's action
    // slot.
    await waitFor(() => {
      expect(
        Array.from(
          dialog.querySelectorAll<HTMLElement>("[data-slot=badge]")
        ).filter((badge) => badge.textContent === listDictionary.status.draft)
          .length
      ).toBe(1);
    });
    expect(
      dialog.querySelector("[data-slot=alert]")
    ).toBeInTheDocument();
  });

  it("locks every input in view mode and reads no stock", async () => {
    renderDialog();

    const reference = await screen.findByLabelText(
      dictionary.form.reference.label
    );
    expect(reference).toBeDisabled();
    expect(reference).toHaveValue("PO-101");
    expect(
      screen.queryByRole("button", { name: dictionary.form.submitLabel })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: dictionary.form.lines.add })
    ).not.toBeInTheDocument();
    expect(getIngredientStock).not.toHaveBeenCalled();
  });

  it("shows the not-found state when the by-id read misses", async () => {
    renderDialog({ detail: null });

    expect(
      await screen.findByText(detailDictionary.notFound)
    ).toBeInTheDocument();
  });

  it("offers send and cancel for a draft order and sends through the confirm", async () => {
    renderDialog();

    await screen.findByLabelText(dictionary.form.reference.label);

    expect(
      screen.getByRole("button", { name: listDictionary.rowMenu.send })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: listDictionary.rowMenu.cancel })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: listDictionary.rowMenu.send })
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.confirmDialogs.send.confirm,
      })
    );

    await waitFor(() => {
      expect(sendPurchaseOrder).toHaveBeenCalledWith(testOrder.id);
      expect(screen.getByText(dictionary.toasts.sent)).toBeInTheDocument();
    });
  });

  it("closes a received order", async () => {
    renderDialog({ order: makeSummary({ status: "received" }) });

    await screen.findByLabelText(dictionary.form.reference.label);

    fireEvent.click(
      screen.getByRole("button", { name: listDictionary.rowMenu.close })
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.confirmDialogs.close.confirm,
      })
    );

    await waitFor(() => {
      expect(closePurchaseOrder).toHaveBeenCalledWith(testOrder.id);
    });
  });

  it("opens the receive dialog with the receive button", async () => {
    renderDialog({ order: makeSummary({ status: "sent" }) });

    await screen.findByLabelText(dictionary.form.reference.label);

    fireEvent.click(
      screen.getByRole("button", { name: listDictionary.rowMenu.receive })
    );

    expect(
      await screen.findByRole("heading", {
        name: `${dictionary.receiveDialog.title} — ${testOrder.supplierName}`,
      })
    ).toBeInTheDocument();
  });

  it("offers no transitions for a closed order", async () => {
    renderDialog({ order: makeSummary({ status: "closed" }) });

    await screen.findByLabelText(dictionary.form.reference.label);

    expect(
      screen.queryByRole("button", { name: listDictionary.rowMenu.send })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: listDictionary.rowMenu.receive })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: listDictionary.rowMenu.close })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: listDictionary.rowMenu.cancel })
    ).not.toBeInTheDocument();
  });

  it("keeps the transitions hidden for a role without the update grant", async () => {
    renderDialog({ workspaceRole: "member" });

    await screen.findByLabelText(dictionary.form.reference.label);

    expect(
      screen.queryByRole("button", { name: listDictionary.rowMenu.send })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: listDictionary.rowMenu.cancel })
    ).not.toBeInTheDocument();
  });
});
