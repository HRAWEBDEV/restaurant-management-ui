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

import { getStock } from "../../services/inventory-stock-service";
import type {
  GetStockErrorStatus,
  GetStockResponse,
} from "../../services/inventory-stock-service";
import { StockList } from "../StockList";

const dictionary = inventoryFa.stock;
const list = dictionary.list;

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

type RenderListProps = {
  /** The stock rows the engine answers with. */
  data?: GetStockResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the stock query with an axios error of this status. */
  errorStatus?: GetStockErrorStatus | 500;
};

function renderList({
  data = response,
  pending = false,
  errorStatus,
}: RenderListProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  if (pending) {
    vi.mocked(getStock).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getStock).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getStock).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole: "admin" });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <StockList dictionary={dictionary} />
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

describe("StockList", () => {
  it("renders every stock row with quantities in the locale digits and units", async () => {
    renderList();

    const rowA = await findRowByName("آرد گندم");

    // fa digits with up to 4 fraction digits: 1250.5 → "۱٬۲۵۰٫۵" + unit.
    expect(within(rowA!).getByText("۱٬۲۵۰٫۵")).toBeInTheDocument();
    expect(within(rowA!).getAllByText("گرم").length).toBeGreaterThan(0);
    expect(within(rowA!).getByText(list.active)).toBeInTheDocument();

    const rowB = await findRowByName("شکر");
    // Missing par rows render the placeholder dashes.
    expect(within(rowB!).getAllByText(list.noPar)).toHaveLength(2);
    expect(within(rowB!).getByText(list.archived)).toBeInTheDocument();
  });

  it("renders the static movement-type legend", () => {
    renderList();

    expect(screen.getByText(`${dictionary.legend.label}:`)).toBeInTheDocument();
    expect(screen.getByText(dictionary.legend.receipt)).toBeInTheDocument();
    expect(screen.getByText(dictionary.legend.depletion)).toBeInTheDocument();
    expect(screen.getByText(dictionary.legend.waste)).toBeInTheDocument();
    expect(screen.getByText(dictionary.legend.countAdjustment)).toBeInTheDocument();
    expect(screen.getByText(dictionary.legend.manualAdjustment)).toBeInTheDocument();
  });

  it("renders no create button — the projection is read-only", () => {
    renderList();

    expect(
      screen.queryByRole("button", { name: dictionary.belowPar })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: dictionary.belowPar })
    ).toBeInTheDocument();
  });

  it("keeps the filters disabled and shows the loading bar while pending", () => {
    renderList({ pending: true });

    expect(
      screen.getByRole("progressbar", { name: dictionary.loading })
    ).toBeInTheDocument();
    // Base UI's switch marks disabled state with aria-disabled/data-disabled
    // rather than the HTML disabled attribute.
    expect(
      screen.getByRole("switch", { name: dictionary.belowPar })
    ).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByLabelText(list.search.label)).toBeDisabled();
  });

  it("re-queries with the string belowPar param when the toggle flips", async () => {
    renderList();

    await screen.findByText("آرد گندم");
    expect(getStock).toHaveBeenCalledWith({ belowPar: undefined });

    fireEvent.click(
      screen.getByRole("switch", { name: dictionary.belowPar })
    );

    await waitFor(() => {
      expect(getStock).toHaveBeenCalledWith({ belowPar: true });
    });
  });

  it("filters the rows by the search query", async () => {
    renderList();

    const search = await screen.findByLabelText(list.search.label);
    fireEvent.change(search, { target: { value: "شکر" } });

    await waitFor(() => {
      expect(screen.queryByText("آرد گندم")).not.toBeInTheDocument();
    });
    expect(screen.getByText("شکر")).toBeInTheDocument();
  });

  it("shows the empty message when the projection is empty", async () => {
    renderList({ data: { stock: [] } });

    expect(await screen.findByText(list.empty)).toBeInTheDocument();
  });

  it("renders the error state when the query fails", async () => {
    renderList({ errorStatus: 500 });

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.errors.generic)
      ).toBeInTheDocument();
    });
  });

  it("selects and deselects a row when the row is clicked", async () => {
    renderList();

    const rowA = (await findRowByName("آرد گندم"))!;
    expect(rowA).toHaveAttribute("aria-selected", "false");

    fireEvent.click(rowA);
    expect(rowA).toHaveAttribute("aria-selected", "true");
    expect(rowA).toHaveAttribute("data-state", "selected");

    // Clicking again toggles the selection back off.
    fireEvent.click(rowA);
    expect(rowA).toHaveAttribute("aria-selected", "false");
    expect(rowA).not.toHaveAttribute("data-state");
  });

  it("keeps other rows' selections independent", async () => {
    renderList();

    const rowA = (await findRowByName("آرد گندم"))!;
    const rowB = screen.getByText("شکر").closest("tr")!;

    fireEvent.click(rowA);
    fireEvent.click(rowB);

    expect(rowA).toHaveAttribute("aria-selected", "true");
    expect(rowB).toHaveAttribute("aria-selected", "true");

    fireEvent.click(rowA);

    expect(rowA).toHaveAttribute("aria-selected", "false");
    expect(rowB).toHaveAttribute("aria-selected", "true");
  });
});
