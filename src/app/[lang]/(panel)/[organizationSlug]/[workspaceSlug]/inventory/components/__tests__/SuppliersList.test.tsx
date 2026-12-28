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

vi.mock("../../services/inventory-supplier-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-supplier-service")
    >();

  return {
    ...actual,
    getSuppliers: vi.fn(),
    updateSupplier: vi.fn(),
  };
});

import {
  getSuppliers,
  updateSupplier,
} from "../../services/inventory-supplier-service";
import type {
  GetSuppliersErrorStatus,
  GetSuppliersResponse,
} from "../../services/inventory-supplier-service";
import { SuppliersList } from "../SuppliersList";

const dictionary = inventoryFa.suppliers;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testSupplierA = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  workspaceId,
  name: "خواربار مرکزی",
  email: "info@example.com",
  phone: "02112345678",
  notes: null as string | null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testSupplierB = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "آب‌میوه جنوب",
  email: null as string | null,
  phone: null as string | null,
  notes: null as string | null,
  isActive: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const response: GetSuppliersResponse = {
  suppliers: [testSupplierA, testSupplierB],
};

type RenderListProps = {
  /** The effective workspace role; `member` holds no inventory grants. */
  workspaceRole?: "admin" | "member";
  /** The suppliers the engine answers with. */
  data?: GetSuppliersResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the suppliers query with an axios error of this status. */
  errorStatus?: GetSuppliersErrorStatus | 500;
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
    vi.mocked(getSuppliers).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getSuppliers).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getSuppliers).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <SuppliersList dictionary={dictionary} />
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

describe("SuppliersList", () => {
  it("renders every supplier with its contact and state badge", async () => {
    renderList();

    const rowA = await findRowByName("خواربار مرکزی");
    const rowB = await findRowByName("آب‌میوه جنوب");

    expect(within(rowA!).getByText("info@example.com")).toBeInTheDocument();
    expect(within(rowA!).getByText("02112345678")).toBeInTheDocument();
    expect(within(rowA!).getByText(list.active)).toBeInTheDocument();
    // Deactivated rows render both optional-contact placeholders as dashes.
    expect(within(rowB!).getAllByText(list.noEmail)).toHaveLength(2);
    expect(within(rowB!).getByText(list.archived)).toBeInTheDocument();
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

  it("filters the rows by the search query across name, email and phone", async () => {
    renderList();

    const search = await screen.findByLabelText(list.search.label);
    fireEvent.change(search, { target: { value: "info@example.com" } });

    await waitFor(() => {
      expect(screen.queryByText("آب‌میوه جنوب")).not.toBeInTheDocument();
    });
    expect(screen.getByText("خواربار مرکزی")).toBeInTheDocument();
  });

  it("shows the empty message when no supplier exists", async () => {
    renderList({ data: { suppliers: [] } });

    expect(await screen.findByText(list.empty)).toBeInTheDocument();
  });

  it("deactivates a supplier through the confirm dialog", async () => {
    vi.mocked(updateSupplier).mockResolvedValue({
      supplier: { ...testSupplierA, isActive: false },
    });

    renderList();

    await findRowByName("خواربار مرکزی");

    const row = screen.getByText("خواربار مرکزی").closest("tr")!;
    fireEvent.click(
      row.querySelector('button[aria-label="' + list.rowMenu.label + '"]')!
    );
    fireEvent.click(await screen.findByText(list.rowMenu.deactivate));

    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.deactivateDialog.confirm,
      })
    );

    await waitFor(() => {
      expect(updateSupplier).toHaveBeenCalledWith(testSupplierA.id, {
        isActive: false,
      });
      expect(
        screen.getByText(dictionary.toasts.deactivated)
      ).toBeInTheDocument();
    });
  });

  it("reactivates a deactivated supplier straight from the row menu", async () => {
    vi.mocked(updateSupplier).mockResolvedValue({
      supplier: { ...testSupplierB, isActive: true },
    });

    renderList();

    await findRowByName("آب‌میوه جنوب");

    const row = screen.getByText("آب‌میوه جنوب").closest("tr")!;
    fireEvent.click(
      row.querySelector('button[aria-label="' + list.rowMenu.label + '"]')!
    );
    fireEvent.click(await screen.findByText(list.rowMenu.reactivate));

    await waitFor(() => {
      expect(updateSupplier).toHaveBeenCalledWith(testSupplierB.id, {
        isActive: true,
      });
      expect(
        screen.getByText(dictionary.toasts.reactivated)
      ).toBeInTheDocument();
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
    expect(rowA).toHaveAttribute("data-state", "selected");

    // Clicking again toggles the selection back off.
    fireEvent.click(rowA);
    expect(rowA).toHaveAttribute("aria-selected", "false");
    expect(rowA).not.toHaveAttribute("data-state");
  });

  it("keeps other rows' selections independent", async () => {
    renderList();

    const rowA = (await findRowByName("خواربار مرکزی"))!;
    const rowB = screen.getByText("آب‌میوه جنوب").closest("tr")!;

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

    const rowA = (await findRowByName("خواربار مرکزی"))!;

    fireEvent.click(
      within(rowA).getByRole("button", { name: list.rowMenu.label })
    );

    expect(rowA).toHaveAttribute("aria-selected", "false");

    // Close the menu so it does not leak into the next case.
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
  });
});
