import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock("../../services/inventory-recipe-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-recipe-service")
    >();

  return {
    ...actual,
    createRecipe: vi.fn(),
    updateRecipe: vi.fn(),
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

vi.mock("../../../menu/services/catalog-item-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../../menu/services/catalog-item-service")
    >();

  return {
    ...actual,
    getMenuItems: vi.fn(),
    getItemVariants: vi.fn(),
  };
});

import { createRecipe, updateRecipe } from "../../services/inventory-recipe-service";
import { getIngredients } from "../../services/inventory-ingredient-service";
import { getConversions } from "../../services/inventory-conversion-service";
import { getMenuItems, getItemVariants } from "../../../menu/services/catalog-item-service";
import type { RecipeDetail } from "../../schemas/inventory-recipe-schema";
import { RecipeForm } from "../RecipeForm";

const dictionary = inventoryFa.recipes;
const messages = dictionary.form.messages;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testItem = {
  id: "1b671a64-40d5-491e-99b0-da01ff1f3341",
  workspaceId,
  categoryId: null,
  name: "پیتزا مارگاریتا",
  description: null,
  image: null,
  basePrice: 250000,
  taxClassId: null,
  stationId: null,
  isActive: true,
  isSoldOut: false,
  soldOutUntil: null,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testVariant = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  menuItemId: testItem.id,
  name: "متوسط",
  priceDelta: 0,
  isDefault: true,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testIngredient = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "آرد گندم",
  baseUnit: "gram" as const,
  costPerBaseUnit: 50000,
  supplierId: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testConversion = {
  id: "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
  workspaceId,
  fromUnit: "پاکت",
  toUnit: "gram",
  factor: 500,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testRecipeDetail: RecipeDetail = {
  id: "6f9619ff-8b86-d011-b42d-00cf4fc964ff",
  menuItemId: testItem.id,
  variantId: null,
  version: 2,
  yieldQty: 4,
  isCurrent: true,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  menuItemName: testItem.name,
  lines: [
    {
      id: "3f2504e0-4f89-11d3-9a0c-0305e82c3302",
      recipeId: "6f9619ff-8b86-d011-b42d-00cf4fc964ff",
      ingredientId: testIngredient.id,
      quantity: 0.5,
      unit: "gram",
      wastePercent: 0,
      costPerBaseUnit: 50000,
      createdAt: "2026-01-02T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      ingredientName: testIngredient.name,
    },
  ],
};

function mockQueries() {
  vi.mocked(getMenuItems).mockResolvedValue({
    items: [testItem],
    total: 1,
  });
  vi.mocked(getIngredients).mockResolvedValue({
    ingredients: [testIngredient],
  });
  vi.mocked(getConversions).mockResolvedValue({
    conversions: [testConversion],
  });
  vi.mocked(getItemVariants).mockResolvedValue({
    variants: [testVariant],
  });
}

type RenderFormProps = {
  /** The recipe to revise, or `null` to create a new one. */
  recipe?: RecipeDetail | null;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 400 | 403 | 404 | 409;
};

function renderRecipeForm({ recipe = null, errorStatus }: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  mockQueries();

  const createdRecipe: RecipeDetail = {
    ...testRecipeDetail,
    id: "b2f0e44a-0f25-4bb8-8f0f-2e0dd3aa7d21",
    version: 1,
  };

  if (errorStatus) {
    vi.mocked(createRecipe).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateRecipe).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createRecipe).mockResolvedValue({ recipe: createdRecipe });
    vi.mocked(updateRecipe).mockResolvedValue({
      recipe: { ...testRecipeDetail, version: 3 },
    });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <RecipeForm recipe={recipe} dictionary={dictionary} onSuccess={onSuccess} />
      <Toaster />
    </QueryClientProvider>
  );

  return { onSuccess, view };
}

/** Selects an option through the listbox press sequence. */
async function selectOption(ariaLabel: string, name: string) {
  const trigger = screen.getByLabelText(ariaLabel);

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
  fireEvent.click(
    screen.getByRole("button", { name: dictionary.form.submitLabel.create })
  );
}

function submitRevise() {
  fireEvent.click(
    screen.getByRole("button", { name: dictionary.form.submitLabel.edit })
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("RecipeForm", () => {
  it("renders the create fields with one empty line", () => {
    renderRecipeForm();

    expect(
      screen.getByLabelText(dictionary.form.menuItem.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.variant.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.yield.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.ingredients.line.ingredient)
    ).toBeInTheDocument();
  });

  it("creates a recipe with the item-wide scope and the parsed line values", async () => {
    const { onSuccess } = renderRecipeForm();

    await selectOption(dictionary.form.menuItem.label, testItem.name);
    fillLabel(dictionary.form.yield.label, "4");
    await selectOption(
      dictionary.form.ingredients.line.ingredient,
      testIngredient.name
    );
    fillLabel(dictionary.form.ingredients.line.quantity, "0.5");
    submit();

    await waitFor(() => {
      expect(createRecipe).toHaveBeenCalledWith({
        menuItemId: testItem.id,
        variantId: null,
        yieldQty: 4,
        ingredients: [
          {
            ingredientId: testIngredient.id,
            quantity: 0.5,
            unit: "gram",
          },
        ],
      });
      expect(onSuccess).toHaveBeenCalled();
    });
    expect(updateRecipe).not.toHaveBeenCalled();
  });

  it("offers the declared conversion unit alongside the base unit", async () => {
    renderRecipeForm();

    await selectOption(dictionary.form.menuItem.label, testItem.name);
    await selectOption(
      dictionary.form.ingredients.line.ingredient,
      testIngredient.name
    );

    // The base unit prefills; the declared conversion unit is offered too.
    const unitTrigger = await screen.findByLabelText(
      dictionary.form.ingredients.line.unit
    );

    await waitFor(() => {
      expect(unitTrigger).toHaveTextContent("gram");
    });

    fireEvent.click(unitTrigger);

    expect(
      await screen.findByRole("option", { name: "پاکت" })
    ).toBeInTheDocument();
  });

  it("sends an explicit wastePercent only when filled", async () => {
    renderRecipeForm();

    await selectOption(dictionary.form.menuItem.label, testItem.name);
    fillLabel(dictionary.form.yield.label, "2");
    await selectOption(
      dictionary.form.ingredients.line.ingredient,
      testIngredient.name
    );
    fillLabel(dictionary.form.ingredients.line.quantity, "1");
    fillLabel(dictionary.form.ingredients.line.wastePercent, "10");
    submit();

    await waitFor(() => {
      expect(createRecipe).toHaveBeenCalledWith(
        expect.objectContaining({
          ingredients: [
            {
              ingredientId: testIngredient.id,
              quantity: 1,
              unit: "gram",
              wastePercent: 10,
            },
          ],
        })
      );
    });
  });

  it("rejects an out-of-range prep loss with the localized message", async () => {
    renderRecipeForm();

    await selectOption(dictionary.form.menuItem.label, testItem.name);
    fillLabel(dictionary.form.yield.label, "2");
    await selectOption(
      dictionary.form.ingredients.line.ingredient,
      testIngredient.name
    );
    fillLabel(dictionary.form.ingredients.line.wastePercent, "150");
    submit();

    await waitFor(() => {
      expect(screen.getByText(messages.lineWastePercentInvalid)).toBeInTheDocument();
    });

    expect(createRecipe).not.toHaveBeenCalled();
  });

  it("rejects a zero yield with the localized message", async () => {
    renderRecipeForm();

    await selectOption(dictionary.form.menuItem.label, testItem.name);
    fillLabel(dictionary.form.yield.label, "0");
    submit();

    await waitFor(() => {
      expect(screen.getAllByText(messages.yieldPositive).length).toBeGreaterThan(0);
    });

    expect(createRecipe).not.toHaveBeenCalled();
  });

  it("rejects a submit without any line", async () => {
    renderRecipeForm();

    await selectOption(dictionary.form.menuItem.label, testItem.name);
    fillLabel(dictionary.form.yield.label, "2");

    // Removing every line is allowed; the array-level rule catches it on
    // submit.
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.ingredients.line.remove })
    );
    submit();

    await waitFor(() => {
      expect(screen.getByText(messages.atLeastOneLine)).toBeInTheDocument();
    });

    expect(createRecipe).not.toHaveBeenCalled();
  });

  it("revises the prefilled recipe and posts the variant, yield and lines", async () => {
    const { onSuccess } = renderRecipeForm({ recipe: testRecipeDetail });

    await waitFor(() => {
      expect(
        screen.getByLabelText(dictionary.form.yield.label)
      ).toHaveValue("4");
    });

    // The item is fixed in revise mode (the engine resolves it from the
    // addressed row): the menu item select is disabled while the variant
    // scope can move.
    expect(
      screen.getByLabelText(dictionary.form.menuItem.label)
    ).toBeDisabled();

    fillLabel(dictionary.form.yield.label, "6");
    submitRevise();

    await waitFor(() => {
      expect(updateRecipe).toHaveBeenCalledWith(testRecipeDetail.id, {
        yieldQty: 6,
        variantId: null,
        ingredients: [
          {
            ingredientId: testIngredient.id,
            quantity: 0.5,
            unit: "gram",
          },
        ],
      });
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ version: 3 })
      );
    });
    expect(createRecipe).not.toHaveBeenCalled();
  });

  it("shows the conflict toast on a 409 response", async () => {
    renderRecipeForm({ errorStatus: 409 });

    await selectOption(dictionary.form.menuItem.label, testItem.name);
    fillLabel(dictionary.form.yield.label, "2");
    await selectOption(
      dictionary.form.ingredients.line.ingredient,
      testIngredient.name
    );
    fillLabel(dictionary.form.ingredients.line.quantity, "1");
    submit();

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.conflict)
      ).toBeInTheDocument();
    });
  });

  it("shows the not-found toast on a 404 response", async () => {
    renderRecipeForm({ errorStatus: 404 });

    await selectOption(dictionary.form.menuItem.label, testItem.name);
    fillLabel(dictionary.form.yield.label, "2");
    await selectOption(
      dictionary.form.ingredients.line.ingredient,
      testIngredient.name
    );
    fillLabel(dictionary.form.ingredients.line.quantity, "1");
    submit();

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.notFound)
      ).toBeInTheDocument();
    });
  });
});
