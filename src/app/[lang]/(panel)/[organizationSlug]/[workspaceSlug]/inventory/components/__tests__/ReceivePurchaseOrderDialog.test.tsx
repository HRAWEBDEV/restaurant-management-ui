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
import { Toaster } from "@/components/ui/sonner";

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
      receivePurchaseOrder: vi.fn(),
    };
  }
);

import {
  receivePurchaseOrder,
  getPurchaseOrderPath,
} from "../../services/inventory-purchase-order-service";
import type { PurchaseOrderDetail } from "../../schemas/inventory-purchase-order-schema";
import { ReceivePurchaseOrderDialog } from "../ReceivePurchaseOrderDialog";

const dictionary = inventoryFa.purchaseOrders;
const receiveDictionary = dictionary.receiveDialog;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const ingredientId = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const lineId = "8d1d1b9a-2c3e-4f5a-8b7c-6d5e4f3a2b1c";
const orderId = "5e6b1f0e-3a1d-4c2b-9f8a-7d6c5b4a3f2e";

const testOrder: PurchaseOrderDetail = {
  id: orderId,
  workspaceId,
  supplierId: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  status: "sent",
  expectedAt: null as string | null,
  receivedAt: null as string | null,
  reference: "PO-101",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  supplierName: "خواربار مرکزی",
  lines: [
    {
      id: lineId,
      purchaseOrderId: orderId,
      ingredientId,
      quantity: 100,
      unit: "gram",
      unitCost: 50000,
      receivedQuantity: 40,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
};

const ingredientNames = new Map([[ingredientId, "آرد گندم"]]);

type RenderDialogProps = {
  order?: PurchaseOrderDetail;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404;
};

function renderDialog({ order = testOrder, errorStatus }: RenderDialogProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(receivePurchaseOrder).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(receivePurchaseOrder).mockResolvedValue({
      purchaseOrder: {
        ...order,
        status: "received",
        receivedAt: "2026-01-05T00:00:00.000Z",
        lines: order.lines.map((line) => ({
          ...line,
          receivedQuantity: line.receivedQuantity + 60,
        })),
      },
    });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <ReceivePurchaseOrderDialog
            open
            onOpenChange={vi.fn()}
            purchaseOrder={order}
            ingredientNames={ingredientNames}
            dictionary={dictionary}
            onSuccess={onSuccess}
          />
          <Toaster />
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  return { onSuccess, queryClient, view };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReceivePurchaseOrderDialog", () => {
  it("renders one row per line with the ingredient name", () => {
    renderDialog();

    expect(
      screen.getByText(
        `${receiveDictionary.title} — ${testOrder.supplierName}`
      )
    ).toBeInTheDocument();
    expect(screen.getByText("آرد گندم")).toBeInTheDocument();
    expect(
      screen.getByLabelText(receiveDictionary.quantityLabel)
    ).toBeInTheDocument();
  });

  it("prefills the entry with the outstanding amount", () => {
    renderDialog();

    // 100 ordered − 40 received = 60 still outstanding.
    expect(screen.getByLabelText(receiveDictionary.quantityLabel)).toHaveValue(
      "60"
    );
  });

  it("submits the additional amount per line", async () => {
    const { onSuccess } = renderDialog();

    fireEvent.click(
      screen.getByRole("button", { name: receiveDictionary.submit })
    );

    await waitFor(() => {
      expect(receivePurchaseOrder).toHaveBeenCalledWith(orderId, {
        lines: [{ lineId, quantity: 60 }],
      });
      expect(onSuccess).toHaveBeenCalled();
      expect(screen.getByText(dictionary.toasts.received)).toBeInTheDocument();
    });
  });

  it("blocks a submit without any positive entry using the localized message", async () => {
    const { onSuccess } = renderDialog();

    fireEvent.change(
      screen.getByLabelText(receiveDictionary.quantityLabel),
      { target: { value: "" } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: receiveDictionary.submit })
    );

    expect(
      await screen.findByText(receiveDictionary.messages.linesMin)
    ).toBeInTheDocument();
    expect(receivePurchaseOrder).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("rejects a negative entry with the localized message", async () => {
    renderDialog();

    fireEvent.change(
      screen.getByLabelText(receiveDictionary.quantityLabel),
      { target: { value: "-5" } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: receiveDictionary.submit })
    );

    expect(
      await screen.findByText(receiveDictionary.messages.quantityPositive)
    ).toBeInTheDocument();
    expect(receivePurchaseOrder).not.toHaveBeenCalled();
  });

  it("maps a 409 to the conflict toast", async () => {
    renderDialog({ errorStatus: 409 });

    fireEvent.click(
      screen.getByRole("button", { name: receiveDictionary.submit })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.conflict)
      ).toBeInTheDocument();
    });
  });

  it("maps a 404 to the not-found toast", async () => {
    renderDialog({ errorStatus: 404 });

    fireEvent.click(
      screen.getByRole("button", { name: receiveDictionary.submit })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.notFound)
      ).toBeInTheDocument();
    });
  });

  it("exposes the per-order detail path used as the dynamic query key", () => {
    expect(getPurchaseOrderPath(orderId)).toBe(
      `/v1/workspace/inventory/purchase-orders/${orderId}`
    );
  });
});
