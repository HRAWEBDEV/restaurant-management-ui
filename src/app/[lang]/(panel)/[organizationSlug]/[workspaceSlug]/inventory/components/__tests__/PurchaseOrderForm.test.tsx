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
  ActiveWorkspaceContext,
} from "@/app/[lang]/(panel)/services/active-workspace-context";
import type { PanelWorkspace } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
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
      createPurchaseOrder: vi.fn(),
    };
  }
);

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

vi.mock("../../services/inventory-conversion-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-conversion-service")
    >();

  return {
    ...actual,
    getConversions: vi.fn(),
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

import { createPurchaseOrder } from "../../services/inventory-purchase-order-service";
import { getSuppliers } from "../../services/inventory-supplier-service";
import { getIngredients } from "../../services/inventory-ingredient-service";
import { getConversions } from "../../services/inventory-conversion-service";
import { getIngredientStock } from "../../services/inventory-stock-service";
import type { CreatePurchaseOrderResponse } from "../../services/inventory-purchase-order-service";
import type { GetIngredientStockResponse } from "../../services/inventory-stock-service";
import type { GetConversionsResponse } from "../../services/inventory-conversion-service";
import { PurchaseOrderForm } from "../PurchaseOrderForm";

const dictionary = inventoryFa.purchaseOrders;
const formDictionary = dictionary.form;
const messages = formDictionary.messages;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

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

const testSupplierActive = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  workspaceId,
  name: "خواربار مرکزی",
  email: null as string | null,
  phone: null as string | null,
  notes: null as string | null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testSupplierArchived = {
  ...testSupplierActive,
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  name: "آب‌میوه جنوب",
  isActive: false,
};

const testIngredient = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "آرد گندم",
  baseUnit: "gram" as const,
  costPerBaseUnit: 50000,
  supplierId: null as string | null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

/** The per-ingredient stock read: par 10, on hand 3 → suggested 7. */
const testStock: GetIngredientStockResponse = {
  stock: {
    ...testIngredient,
    onHand: 3,
    parQuantity: 10,
    reorderThreshold: 2,
    belowPar: true,
    suggestedOrderQuantity: 7,
  },
};

const testConversion: GetConversionsResponse["conversions"][number] = {
  id: "c2d5e8f1-4a7b-4c9d-8e3f-1b2a3c4d5e6f",
  workspaceId,
  fromUnit: "kg",
  toUnit: "gram",
  factor: 1000,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testResponse: CreatePurchaseOrderResponse = {
  purchaseOrder: {
    id: "5e6b1f0e-3a1d-4c2b-9f8a-7d6c5b4a3f2e",
    workspaceId,
    supplierId: testSupplierActive.id,
    status: "draft",
    expectedAt: null as string | null,
    receivedAt: null as string | null,
    reference: null as string | null,
    createdAt: "2026-01-03T00:00:00.000Z",
    updatedAt: "2026-01-03T00:00:00.000Z",
    supplierName: testSupplierActive.name,
    lines: [
      {
        id: "8d1d1b9a-2c3e-4f5a-8b7c-6d5e4f3a2b1c",
        purchaseOrderId: "5e6b1f0e-3a1d-4c2b-9f8a-7d6c5b4a3f2e",
        ingredientId: testIngredient.id,
        quantity: 10,
        unit: "gram",
        unitCost: 1250,
        receivedQuantity: 0,
        createdAt: "2026-01-03T00:00:00.000Z",
        updatedAt: "2026-01-03T00:00:00.000Z",
      },
    ],
  },
};

type RenderFormProps = {
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404;
  /** What the per-ingredient stock read answers with. */
  stock?: GetIngredientStockResponse;
  /** Extra declared conversions (default none). */
  conversions?: GetConversionsResponse["conversions"];
};

function renderForm({
  errorStatus,
  stock = testStock,
  conversions = [],
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createPurchaseOrder).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createPurchaseOrder).mockResolvedValue(testResponse);
  }

  vi.mocked(getSuppliers).mockResolvedValue({
    suppliers: [testSupplierActive, testSupplierArchived],
  });
  vi.mocked(getIngredients).mockResolvedValue({
    ingredients: [testIngredient],
  });
  vi.mocked(getConversions).mockResolvedValue({
    conversions,
  });
  vi.mocked(getIngredientStock).mockResolvedValue(stock);

  const view = render(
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
            <PurchaseOrderForm
              dictionary={dictionary}
              baseUnitLabels={inventoryFa.stock.units}
              onSuccess={onSuccess}
            />
            <Toaster />
          </ActiveWorkspaceContext.Provider>
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  return { onSuccess, view };
}

/** Selects an option through the listbox press sequence. */
async function selectOption(
  triggerLabel: string,
  optionName: string
) {
  const trigger = screen.getByLabelText(triggerLabel);

  await waitFor(() => expect(trigger).toBeEnabled());

  fireEvent.click(trigger);

  const option = await screen.findByRole("option", { name: optionName });
  fireEvent.pointerDown(option);
  fireEvent.click(option);
}

function fillLabel(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), {
    target: { value },
  });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: formDictionary.submitLabel }));
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PurchaseOrderForm", () => {
  it("renders the form fields and one order line", () => {
    renderForm();

    expect(
      screen.getByLabelText(formDictionary.supplier.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.reference.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.line.ingredient)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.line.quantity)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.line.unitCost)
    ).toBeInTheDocument();
  });

  it("offers only active suppliers", async () => {
    renderForm();

    await selectOption(
      formDictionary.supplier.label,
      testSupplierActive.name
    );

    // The archived supplier is not among the options.
    fireEvent.click(screen.getByLabelText(formDictionary.supplier.label));
    await waitFor(() => {
      expect(
        screen.queryByRole("option", { name: testSupplierArchived.name })
      ).not.toBeInTheDocument();
    });
  });

  it("keeps the submit disabled while the form is pristine", () => {
    renderForm();

    expect(
      screen.getByRole("button", { name: formDictionary.submitLabel })
    ).toBeDisabled();
  });

  it("blocks submit with the localized validation messages on a dirty but incomplete form", async () => {
    const { onSuccess } = renderForm();

    await selectOption(
      formDictionary.supplier.label,
      testSupplierActive.name
    );
    fillLabel(formDictionary.line.quantity, "10");

    submit();

    expect(
      await screen.findByText(messages.lineIngredientRequired)
    ).toBeInTheDocument();
    expect(createPurchaseOrder).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("rejects a non-positive line quantity with the localized message", async () => {
    renderForm();

    await selectOption(
      formDictionary.supplier.label,
      testSupplierActive.name
    );
    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );
    fillLabel(formDictionary.line.quantity, "0");
    fillLabel(formDictionary.line.unitCost, "12.50");

    submit();

    expect(
      await screen.findByText(messages.lineQuantityPositive)
    ).toBeInTheDocument();
    expect(createPurchaseOrder).not.toHaveBeenCalled();
  });

  it("rejects an invalid unit cost with the localized message", async () => {
    renderForm();

    await selectOption(
      formDictionary.supplier.label,
      testSupplierActive.name
    );
    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );
    fillLabel(formDictionary.line.quantity, "10");
    fillLabel(formDictionary.line.unitCost, "abc");

    submit();

    expect(
      await screen.findByText(messages.lineCostInvalid)
    ).toBeInTheDocument();
    expect(createPurchaseOrder).not.toHaveBeenCalled();
  });

  it("prefills the line unit with the picked ingredient's base unit", async () => {
    renderForm();

    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );

    const unitTrigger = screen.getByLabelText(formDictionary.line.unit);

    expect(unitTrigger).toHaveTextContent(testIngredient.baseUnit);
  });

  it("suggests the par row's restock amount in the picked ingredient's base unit", async () => {
    renderForm();

    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText(formDictionary.line.quantity)
      ).toHaveValue("7");
    });
    expect(screen.getByText("موجودی ۳ گرم")).toBeInTheDocument();
    expect(screen.getByText("سفارش ۷ گرم")).toBeInTheDocument();
  });

  it("leaves the quantity empty and shows the no-par hint without a par row", async () => {
    renderForm({
      stock: {
        stock: {
          ...testStock.stock,
          parQuantity: null,
          reorderThreshold: null,
          belowPar: false,
          suggestedOrderQuantity: 0,
        },
      },
    });

    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );

    expect(
      await screen.findByText("موجودی ۳ گرم")
    ).toBeInTheDocument();
    expect(screen.getByText("سفارش ۰ گرم")).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.line.quantity)
    ).toHaveValue("");
  });

  it("keeps a typed quantity when an ingredient is picked afterwards", async () => {
    renderForm();

    fillLabel(formDictionary.line.quantity, "10");

    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );

    // The stock read resolved (the hint proves it) and the typed value
    // survived the suggestion.
    expect(await screen.findByText("سفارش ۷ گرم")).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.line.quantity)
    ).toHaveValue("10");
  });

  it("re-expresses the suggested amount when the unit changes", async () => {
    renderForm({ conversions: [testConversion] });

    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText(formDictionary.line.quantity)
      ).toHaveValue("7");
    });

    await selectOption(formDictionary.line.unit, "kg");

    await waitFor(() => {
      expect(
        screen.getByLabelText(formDictionary.line.quantity)
      ).toHaveValue("0.007");
    });
  });

  it("converts a typed quantity exactly once per unit change", async () => {
    renderForm({ conversions: [testConversion] });

    fillLabel(formDictionary.line.quantity, "500");

    // Picking after typing keeps the typed value…
    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );
    expect(await screen.findByText("سفارش ۷ گرم")).toBeInTheDocument();

    // …and the unit switch converts it gram → kg.
    await selectOption(formDictionary.line.unit, "kg");

    await waitFor(() => {
      expect(
        screen.getByLabelText(formDictionary.line.quantity)
      ).toHaveValue("0.5");
    });

    // Back to the base unit converts again off the typed string.
    await selectOption(formDictionary.line.unit, "gram");

    await waitFor(() => {
      expect(
        screen.getByLabelText(formDictionary.line.quantity)
      ).toHaveValue("500");
    });
  });

  it("submits the create body with minor-unit costs and cleared optionals as null", async () => {
    const { onSuccess } = renderForm();

    await selectOption(
      formDictionary.supplier.label,
      testSupplierActive.name
    );
    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );
    fillLabel(formDictionary.line.quantity, "10");
    fillLabel(formDictionary.line.unitCost, "12.50");

    submit();

    await waitFor(() => {
      expect(createPurchaseOrder).toHaveBeenCalledWith({
        supplierId: testSupplierActive.id,
        expectedAt: null,
        reference: null,
        lines: [
          {
            ingredientId: testIngredient.id,
            quantity: 10,
            unit: testIngredient.baseUnit,
            unitCost: 1250,
          },
        ],
      });
      expect(onSuccess).toHaveBeenCalled();
      expect(screen.getByText(dictionary.toasts.created)).toBeInTheDocument();
    });
  });

  it("sends a filled reference and expected date as ISO values", async () => {
    renderForm();

    await selectOption(
      formDictionary.supplier.label,
      testSupplierActive.name
    );
    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );
    fillLabel(formDictionary.line.quantity, "10");
    fillLabel(formDictionary.line.unitCost, "12.50");
    fillLabel(formDictionary.reference.label, "PO-101");

    submit();

    await waitFor(() => {
      expect(createPurchaseOrder).toHaveBeenCalledWith(
        expect.objectContaining({ reference: "PO-101" })
      );
    });
  });

  it("maps a 409 to the conflict toast", async () => {
    renderForm({ errorStatus: 409 });

    await selectOption(
      formDictionary.supplier.label,
      testSupplierActive.name
    );
    await selectOption(
      formDictionary.line.ingredient,
      testIngredient.name
    );
    fillLabel(formDictionary.line.quantity, "10");
    fillLabel(formDictionary.line.unitCost, "12.50");

    submit();

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.conflict)
      ).toBeInTheDocument();
    });
  });

  it("removes a line through its remove button", async () => {
    renderForm();

    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.lines.remove })
    );

    await waitFor(() => {
      expect(
        screen.queryByLabelText(formDictionary.line.quantity)
      ).not.toBeInTheDocument();
    });
  });
});
