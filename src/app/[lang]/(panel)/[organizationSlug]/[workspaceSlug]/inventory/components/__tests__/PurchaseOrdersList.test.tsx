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

import {
  getPurchaseOrders,
  sendPurchaseOrder,
  cancelPurchaseOrder,
  getPurchaseOrder,
} from "../../services/inventory-purchase-order-service";
import { getIngredients } from "../../services/inventory-ingredient-service";
import type {
  GetPurchaseOrdersErrorStatus,
  GetPurchaseOrdersResponse,
} from "../../services/inventory-purchase-order-service";
import { PurchaseOrdersList } from "../PurchaseOrdersList";

const dictionary = inventoryFa.purchaseOrders;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const supplierId = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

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

const response: GetPurchaseOrdersResponse = {
  purchaseOrders: [testOrderDraft, testOrderSent],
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
                <PurchaseOrdersList dictionary={dictionary} />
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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PurchaseOrdersList", () => {
  it("renders every order with its status badge and reference", async () => {
    renderList();

    const rowA = await findRowByName("خواربار مرکزی");
    const rowB = await findRowByName("آب‌میوه جنوب");

    expect(within(rowA!).getByText(list.status.draft)).toBeInTheDocument();
    expect(within(rowA!).getByText("PO-101")).toBeInTheDocument();
    expect(within(rowB!).getByText(list.status.sent)).toBeInTheDocument();
    // The optional reference renders its dash placeholder when empty.
    expect(within(rowB!).getAllByText(list.noReference).length).toBeGreaterThan(0);
  });

  it("keeps the create button hidden for a role without the create grant", () => {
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

  it("filters the rows by the search query across supplier and reference", async () => {
    renderList();

    const search = await screen.findByLabelText(list.search.label);
    fireEvent.change(search, { target: { value: "PO-101" } });

    await waitFor(() => {
      expect(screen.queryByText("آب‌میوه جنوب")).not.toBeInTheDocument();
    });
    expect(screen.getByText("خواربار مرکزی")).toBeInTheDocument();
  });

  it("shows the empty message when no order exists", async () => {
    renderList({ data: { purchaseOrders: [] } });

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

  it("does not offer cancel for an order that is not draft or sent", async () => {
    renderList({
      data: {
        purchaseOrders: [
          { ...testOrderDraft, status: "received" as const },
        ],
      },
    });

    await openRowMenu("خواربار مرکزی");

    expect(await screen.findByText(list.rowMenu.view)).toBeInTheDocument();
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

  it("opens the detail dialog from the row menu's view entry", async () => {
    vi.mocked(getPurchaseOrder).mockResolvedValue({
      purchaseOrder: {
        ...testOrderDraft,
        lines: [],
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
