import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock("../../services/inventory-ingredient-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-ingredient-service")
    >();

  return {
    ...actual,
    createIngredient: vi.fn(),
    updateIngredient: vi.fn(),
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

import {
  INVENTORY_INGREDIENTS_PATH,
  createIngredient,
  updateIngredient,
} from "../../services/inventory-ingredient-service";
import { getSuppliers } from "../../services/inventory-supplier-service";
import type { InventoryIngredient } from "../../schemas/inventory-ingredient-schema";
import { IngredientForm } from "../IngredientForm";

const dictionary = inventoryFa.ingredients;
const messages = dictionary.form.messages;

const testIngredient: InventoryIngredient = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "آرد گندم",
  baseUnit: "gram",
  costPerBaseUnit: 50000,
  supplierId: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testSupplier = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "خواربار مرکزی",
  email: null,
  phone: null,
  notes: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  ingredient?: InventoryIngredient | null;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404 | 400;
};

function renderIngredientForm({
  ingredient = null,
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData([INVENTORY_INGREDIENTS_PATH], {
    ingredients: [testIngredient],
  });

  const onSuccess = vi.fn();

  vi.mocked(getSuppliers).mockResolvedValue({ suppliers: [testSupplier] });

  if (errorStatus) {
    vi.mocked(createIngredient).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateIngredient).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createIngredient).mockResolvedValue({ ingredient: testIngredient });
    vi.mocked(updateIngredient).mockResolvedValue({ ingredient: testIngredient });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <IngredientForm
        ingredient={ingredient}
        dictionary={dictionary}
        workspaceCurrency="IRR"
        workspaceMinorUnits={0}
        onSuccess={onSuccess}
      />
      <Toaster />
    </QueryClientProvider>
  );

  return { onSuccess, view };
}

function fillName(value: string) {
  fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
    target: { value },
  });
}

function fillCost(value: string) {
  fireEvent.change(screen.getByLabelText(dictionary.form.cost.label), {
    target: { value },
  });
}

function submit(mode: "create" | "edit") {
  fireEvent.click(
    screen.getByRole("button", { name: dictionary.form.submitLabel[mode] })
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("IngredientForm", () => {
  it("renders the form fields in create mode", () => {
    renderIngredientForm();

    expect(
      screen.getByLabelText(dictionary.form.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.baseUnit.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.cost.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.supplier.label)
    ).toBeInTheDocument();
  });

  it("prefills the cost in major units from the ingredient's minor units", () => {
    renderIngredientForm({ ingredient: testIngredient });

    // minorUnits 0 → 50000 minor units prefill as "50000", thousand-grouped
    // by the currency input with the currency suffix.
    expect(screen.getByLabelText(dictionary.form.cost.label)).toHaveValue(
      "50,000 IRR"
    );
  });

  it("rejects a too-long name with the localized message and never calls the service", async () => {
    const { onSuccess } = renderIngredientForm();

    fillName("ا".repeat(101));
    submit("create");

    await waitFor(() => {
      expect(screen.getByText(messages.nameTooLong)).toBeInTheDocument();
    });

    expect(createIngredient).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("creates an ingredient with an explicit null supplier when none is chosen", async () => {
    const { onSuccess } = renderIngredientForm();

    fillName("شکر");
    fillCost("25000");
    submit("create");

    await waitFor(() => {
      expect(createIngredient).toHaveBeenCalledWith({
        name: "شکر",
        baseUnit: "gram",
        costPerBaseUnit: 25000,
        supplierId: null,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
    expect(updateIngredient).not.toHaveBeenCalled();
  });

  it("closes after save when the close-after-save switch is on (default)", async () => {
    const { onSuccess } = renderIngredientForm();

    expect(
      screen.getByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).toBeChecked();

    fillName("شکر");
    fillCost("25000");
    submit("create");

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("keeps the form open with cleared name and cost and refocuses the name when close-after-save is off", async () => {
    const { onSuccess } = renderIngredientForm();

    const switchInput = screen.getByRole("switch", {
      name: dictionary.form.closeAfterSave.label,
    });
    expect(switchInput).toBeChecked();
    fireEvent.click(switchInput);

    fillName("شکر");
    fillCost("25000");
    submit("create");

    await waitFor(() => {
      expect(createIngredient).toHaveBeenCalledWith({
        name: "شکر",
        baseUnit: "gram",
        costPerBaseUnit: 25000,
        supplierId: null,
      });
    });

    // Batch entry: the dialog stays open (no onSuccess), the name and cost
    // clear for the next ingredient while the base unit and supplier stay.
    expect(onSuccess).not.toHaveBeenCalled();

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    await waitFor(() => {
      expect(nameField).toHaveFocus();
    });
    expect(nameField).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.cost.label) as HTMLInputElement
    ).toHaveValue("");
  });

  it("does not render the close-after-save switch in edit mode", () => {
    renderIngredientForm({ ingredient: testIngredient });

    expect(
      screen.queryByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).not.toBeInTheDocument();
  });

  it("updates the given ingredient in edit mode", async () => {
    renderIngredientForm({ ingredient: testIngredient });

    fillName("آرد سبوس‌دار");
    fillCost("60000");
    submit("edit");

    await waitFor(() => {
      expect(updateIngredient).toHaveBeenCalledWith(testIngredient.id, {
        name: "آرد سبوس‌دار",
        baseUnit: "gram",
        costPerBaseUnit: 60000,
        supplierId: null,
      });
    });
    expect(createIngredient).not.toHaveBeenCalled();
  });

  it("shows the base-unit-locked toast on a 409 when the base unit changed", async () => {
    renderIngredientForm({ ingredient: testIngredient, errorStatus: 409 });

    // Open the base-unit select and pick "ml" through the listbox — Base UI
    // select items commit on a pointerdown + click press sequence.
    fireEvent.click(screen.getByLabelText(dictionary.form.baseUnit.label));
    const mlOption = await screen.findByRole("option", { name: "ml" });
    fireEvent.pointerDown(mlOption);
    fireEvent.click(mlOption);
    submit("edit");

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.baseUnitLocked)
      ).toBeInTheDocument();
    });
  });

  it("shows the name-conflict toast on a 409 when the base unit did not change", async () => {
    renderIngredientForm({ ingredient: testIngredient, errorStatus: 409 });

    fillName("آرد گندم دوم");
    submit("edit");

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.nameConflict)
      ).toBeInTheDocument();
    });
  });

  it("shows the forbidden toast on a 403 response", async () => {
    renderIngredientForm({ errorStatus: 403 });

    fillName("شکر");
    fillCost("10000");
    submit("create");

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.forbidden)
      ).toBeInTheDocument();
    });
  });
});
