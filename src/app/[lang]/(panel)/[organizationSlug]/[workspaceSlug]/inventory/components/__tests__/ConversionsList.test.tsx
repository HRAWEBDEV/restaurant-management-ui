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

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock("../../services/inventory-conversion-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-conversion-service")
    >();

  return {
    ...actual,
    getConversions: vi.fn(),
    deleteConversion: vi.fn(),
    addSystemUnitConversion: vi.fn(),
  };
});

import {
  getConversions,
  deleteConversion,
  addSystemUnitConversion,
} from "../../services/inventory-conversion-service";
import type {
  GetConversionsErrorStatus,
  GetConversionsResponse,
} from "../../services/inventory-conversion-service";
import { ConversionsList } from "../ConversionsList";

const dictionary = inventoryFa.conversions;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testConversionA = {
  id: "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
  workspaceId,
  fromUnit: "کیلوگرم",
  toUnit: "گرم",
  factor: 1000,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testConversionB = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  fromUnit: "پاکت",
  toUnit: "each",
  factor: 12,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const response: GetConversionsResponse = {
  conversions: [testConversionA, testConversionB],
};

type RenderListProps = {
  /** The effective workspace role; `member` holds no inventory grants. */
  workspaceRole?: "admin" | "member";
  /** The conversions the engine answers with. */
  data?: GetConversionsResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the conversions query with an axios error of this status. */
  errorStatus?: GetConversionsErrorStatus | 500;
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
    vi.mocked(getConversions).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getConversions).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getConversions).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <ConversionsList dictionary={dictionary} />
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

describe("ConversionsList", () => {
  it("renders every conversion with its direction and factor", async () => {
    renderList();

    const rowA = await findRowByName("کیلوگرم");

    expect(within(rowA!).getByText("گرم")).toBeInTheDocument();
    expect(within(rowA!).getByText("1000")).toBeInTheDocument();
  });

  it("renders the create and seed buttons only with the manage grant", () => {
    renderList({ workspaceRole: "member" });

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: dictionary.seedSystem.label })
    ).not.toBeInTheDocument();
  });

  it("keeps the search disabled and shows the loading bar while pending", () => {
    renderList({ pending: true });

    expect(
      screen.getByRole("progressbar", { name: dictionary.loading })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(list.search.label)).toBeDisabled();
  });

  it("filters the rows by the search query across both units", async () => {
    renderList();

    const search = await screen.findByLabelText(list.search.label);
    fireEvent.change(search, { target: { value: "گرم" } });

    // The match hits the to-unit of conversion A only.
    await waitFor(() => {
      expect(screen.queryByText("پاکت")).not.toBeInTheDocument();
    });
    expect(screen.getByText("کیلوگرم")).toBeInTheDocument();
  });

  it("shows the empty message pointing at the system seed when nothing is declared", async () => {
    renderList({ data: { conversions: [] } });

    expect(await screen.findByText(list.empty)).toBeInTheDocument();
  });

  it("seeds the system units and toasts the added/skipped counts", async () => {
    vi.mocked(addSystemUnitConversion).mockResolvedValue({
      system: { added: 5, skipped: 2, total: 7 },
    });

    renderList();

    fireEvent.click(
      await screen.findByRole("button", { name: dictionary.seedSystem.label })
    );

    await waitFor(() => {
      expect(addSystemUnitConversion).toHaveBeenCalled();
      expect(screen.getByText("5 تبدیل اضافه و 2 تبدیل از قبل موجود رد شد.")).toBeInTheDocument();
    });
  });

  it("deletes a conversion from the row menu", async () => {
    vi.mocked(deleteConversion).mockResolvedValue({
      conversion: testConversionA,
    });

    renderList();

    await findRowByName("کیلوگرم");

    const row = screen.getByText("کیلوگرم").closest("tr")!;
    fireEvent.click(
      row.querySelector('button[aria-label="' + list.rowMenu.label + '"]')!
    );
    fireEvent.click(await screen.findByText(list.rowMenu.delete));

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.deleteDialog.confirm,
      })
    );

    await waitFor(() => {
      expect(deleteConversion).toHaveBeenCalledWith(testConversionA.id);
      expect(screen.getByText(dictionary.toasts.deleted)).toBeInTheDocument();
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

    const rowA = (await findRowByName("کیلوگرم"))!;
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

    const rowA = (await findRowByName("کیلوگرم"))!;
    const rowB = screen.getByText("پاکت").closest("tr")!;

    fireEvent.click(rowA);
    fireEvent.click(rowB);

    expect(rowA).toHaveAttribute("aria-selected", "true");
    expect(rowB).toHaveAttribute("aria-selected", "true");

    fireEvent.click(rowA);

    expect(rowA).toHaveAttribute("aria-selected", "false");
    expect(rowB).toHaveAttribute("aria-selected", "true");
  });

  it("does not toggle selection when the row menu opens", async () => {
    renderList();

    const rowA = (await findRowByName("کیلوگرم"))!;

    fireEvent.click(
      within(rowA).getByRole("button", { name: list.rowMenu.label })
    );

    expect(rowA).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
