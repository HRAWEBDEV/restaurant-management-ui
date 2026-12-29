import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock("../../services/inventory-movement-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-movement-service")
    >();

  return {
    ...actual,
    recordWaste: vi.fn(),
    recordAdjustment: vi.fn(),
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

import { recordWaste, recordAdjustment } from "../../services/inventory-movement-service";
import { getIngredients } from "../../services/inventory-ingredient-service";
import type { InventoryIngredient } from "../../schemas/inventory-ingredient-schema";
import type { GetIngredientsResponse } from "../../services/inventory-ingredient-service";
import { MovementForm } from "../MovementForm";

const dictionary = inventoryFa.wasteAdjustments;
const messages = dictionary.messages;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testIngredients: InventoryIngredient[] = [
  {
    id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    workspaceId,
    name: "آرد گندم",
    baseUnit: "gram",
    costPerBaseUnit: 50000,
    supplierId: null,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    workspaceId,
    name: "شکر",
    baseUnit: "gram",
    costPerBaseUnit: 30000,
    supplierId: null,
    isActive: false,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
];

const ingredientsResponse: GetIngredientsResponse = {
  ingredients: testIngredients,
};

type RenderFormProps = {
  mode?: "waste" | "adjustment";
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 400 | 403 | 404 | 409;
};

function renderMovementForm({ mode = "waste", errorStatus }: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  vi.mocked(getIngredients).mockResolvedValue(ingredientsResponse);

  if (errorStatus) {
    vi.mocked(recordWaste).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(recordAdjustment).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(recordWaste).mockResolvedValue({
      movement: {
        seq: 1,
        workspaceId,
        ingredientId: testIngredients[0].id,
        type: mode === "waste" ? "waste" : "manual_adjustment",
        quantity: -500,
        unit: "gram",
        unitCost: 50000,
        sourceType: null,
        sourceId: null,
        actorUserId: "u1",
        reason: "خرابی",
        createdAt: "2026-01-03T00:00:00.000Z",
      },
    });
    vi.mocked(recordAdjustment).mockResolvedValue({
      movement: {
        seq: 2,
        workspaceId,
        ingredientId: testIngredients[0].id,
        type: "manual_adjustment",
        quantity: 500,
        unit: "gram",
        unitCost: 50000,
        sourceType: null,
        sourceId: null,
        actorUserId: "u1",
        reason: "اصلاح",
        createdAt: "2026-01-03T00:00:00.000Z",
      },
    });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <MovementForm
        mode={mode}
        dictionary={dictionary}
        onSuccess={onSuccess}
      />
      <Toaster />
    </QueryClientProvider>
  );

  return { onSuccess, view };
}

/** Selects the ingredient through the listbox press sequence. */
async function selectIngredient(name: string) {
  // The select stays disabled while the ingredients query is pending; the
  // options only exist once it resolves.
  const trigger = screen.getByLabelText(dictionary.form.ingredient.label);

  await waitFor(() => expect(trigger).toBeEnabled());

  fireEvent.click(trigger);

  const option = await screen.findByRole("option", { name });
  fireEvent.pointerDown(option);
  fireEvent.click(option);
}

function fillLabel(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), {
    target: { value },
  });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: dictionary.form.submit }));
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("MovementForm", () => {
  it("renders the form fields", async () => {
    renderMovementForm();

    expect(
      screen.getByLabelText(dictionary.form.ingredient.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.quantity.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.unit.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.reason.label)
    ).toBeInTheDocument();
  });

  it("prefills the unit with the picked ingredient's base unit", async () => {
    renderMovementForm();

    await selectIngredient("آرد گندم");

    await waitFor(() => {
      expect(screen.getByLabelText(dictionary.form.unit.label)).toHaveValue(
        "gram"
      );
    });
  });

  it("rejects a zero waste quantity with the localized message and never calls the service", async () => {
    const { onSuccess } = renderMovementForm({ mode: "waste" });

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "0");
    fillLabel(dictionary.form.reason.label, "خرابی");
    submit();

    await waitFor(() => {
      expect(screen.getByText(messages.quantityPositive)).toBeInTheDocument();
    });

    expect(recordWaste).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("rejects a negative waste quantity", async () => {
    renderMovementForm({ mode: "waste" });

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "-5");
    fillLabel(dictionary.form.reason.label, "خرابی");
    submit();

    // The zero-quantity test above already showed this message; sonner's
    // store keeps earlier toasts alive, so match any copy of it.
    await waitFor(() => {
      expect(screen.getAllByText(messages.quantityPositive).length).toBeGreaterThan(0);
    });

    expect(recordWaste).not.toHaveBeenCalled();
  });

  it("accepts a negative adjustment quantity and sends it signed", async () => {
    const { onSuccess } = renderMovementForm({ mode: "adjustment" });

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "-5");
    fillLabel(dictionary.form.reason.label, "اصلاح شمارش");
    submit();

    await waitFor(() => {
      expect(recordAdjustment).toHaveBeenCalledWith({
        ingredientId: testIngredients[0].id,
        quantity: -5,
        unit: "gram",
        reason: "اصلاح شمارش",
      });
      expect(onSuccess).toHaveBeenCalled();
    });
    expect(recordWaste).not.toHaveBeenCalled();
  });

  it("rejects a zero adjustment quantity", async () => {
    renderMovementForm({ mode: "adjustment" });

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "0");
    fillLabel(dictionary.form.reason.label, "اصلاح");
    submit();

    await waitFor(() => {
      expect(screen.getByText(messages.quantityNonZero)).toBeInTheDocument();
    });

    expect(recordAdjustment).not.toHaveBeenCalled();
  });

  it("creates a waste movement with the parsed decimal quantity", async () => {
    const { onSuccess } = renderMovementForm({ mode: "waste" });

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "1.5");
    fillLabel(dictionary.form.reason.label, "خرابی");
    submit();

    await waitFor(() => {
      expect(recordWaste).toHaveBeenCalledWith({
        ingredientId: testIngredients[0].id,
        quantity: 1.5,
        unit: "gram",
        reason: "خرابی",
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("requires a reason before submitting", async () => {
    renderMovementForm();

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "2");
    submit();

    await waitFor(() => {
      expect(screen.getByText(messages.reasonRequired)).toBeInTheDocument();
    });

    expect(recordWaste).not.toHaveBeenCalled();
  });

  it("shows the conversion-missing toast on a 409 response", async () => {
    renderMovementForm({ errorStatus: 409 });

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "2");
    fillLabel(dictionary.form.reason.label, "خرابی");
    submit();

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.conversionMissing)
      ).toBeInTheDocument();
    });
  });

  it("shows the not-found toast on a 404 response", async () => {
    renderMovementForm({ errorStatus: 404 });

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "2");
    fillLabel(dictionary.form.reason.label, "خرابی");
    submit();

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.notFound)
      ).toBeInTheDocument();
    });
  });

  it("shows the forbidden toast on a 403 response", async () => {
    renderMovementForm({ errorStatus: 403 });

    await selectIngredient("آرد گندم");
    fillLabel(dictionary.form.quantity.label, "2");
    fillLabel(dictionary.form.reason.label, "خرابی");
    submit();

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.forbidden)
      ).toBeInTheDocument();
    });
  });
});
