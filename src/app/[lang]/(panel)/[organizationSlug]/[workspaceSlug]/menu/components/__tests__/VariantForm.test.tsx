import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import menuFa from "@/internalization/dictionaries/menu/fa.json";

vi.mock("../../services/catalog-item-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-item-service")
    >();

  return {
    ...actual,
    createItemVariant: vi.fn(),
    updateItemVariant: vi.fn(),
  };
});

import {
  createItemVariant,
  updateItemVariant,
} from "../../services/catalog-item-service";
import type { ItemVariant } from "../../schemas/catalog-item-schema";
import { VariantForm } from "../VariantForm";

const dictionary = menuFa.items;
const formDictionary = dictionary.editor.variantForm;
const toasts = dictionary.editor.variants.toasts;

const ITEM_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const testVariant: ItemVariant = {
  id: "c1a7e2d0-0000-4000-8000-000000000001",
  menuItemId: ITEM_ID,
  name: "اندازه بزرگ",
  priceDelta: 50000,
  isDefault: false,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  variant?: ItemVariant | null;
  /** Reject the create/update mutation with an axios error of this status. */
  errorStatus?: 400 | 403 | 404 | 409;
};

function renderVariantForm({
  variant = null,
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    const rejection = Object.assign(new Error(String(errorStatus)), {
      isAxiosError: true,
      response: { status: errorStatus },
    });

    vi.mocked(createItemVariant).mockRejectedValue(rejection);
    vi.mocked(updateItemVariant).mockRejectedValue(rejection);
  } else {
    vi.mocked(createItemVariant).mockResolvedValue({
      variant: testVariant,
    } as Awaited<ReturnType<typeof createItemVariant>>);
    vi.mocked(updateItemVariant).mockResolvedValue({
      variant: testVariant,
    } as unknown as Awaited<ReturnType<typeof updateItemVariant>>);
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <VariantForm
        itemId={ITEM_ID}
        variant={variant}
        minorUnits={2}
        dictionary={dictionary}
        onSuccess={onSuccess}
      />
      <Toaster />
    </QueryClientProvider>
  );

  return { onSuccess, view };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("VariantForm", () => {
  it("renders every field in create mode", () => {
    renderVariantForm();

    expect(
      screen.getByLabelText(formDictionary.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.priceDelta.label)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: formDictionary.isDefault.label })
    ).toBeInTheDocument();
  });

  it("rejects an empty form with the localized message and never calls the service", async () => {
    const { onSuccess } = renderVariantForm();

    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(formDictionary.messages.nameRequired)
      ).toBeInTheDocument();
    });

    expect(createItemVariant).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("rejects a non-numeric delta with the localized message", async () => {
    renderVariantForm();

    fireEvent.change(screen.getByLabelText(formDictionary.name.label), {
      target: { value: "اندازه بزرگ" },
    });
    fireEvent.change(
      screen.getByLabelText(formDictionary.priceDelta.label),
      { target: { value: "12.5abc" } }
    );
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(formDictionary.messages.priceInvalid)
      ).toBeInTheDocument();
    });

    expect(createItemVariant).not.toHaveBeenCalled();
  });

  it("creates a variant and converts the signed major-unit delta into minor units", async () => {
    const { onSuccess } = renderVariantForm();

    fireEvent.change(screen.getByLabelText(formDictionary.name.label), {
      target: { value: "اندازه بزرگ" },
    });
    fireEvent.change(
      screen.getByLabelText(formDictionary.priceDelta.label),
      { target: { value: "500.00" } }
    );
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(createItemVariant).toHaveBeenCalledWith(ITEM_ID, {
        name: "اندازه بزرگ",
        priceDelta: 50000,
        isDefault: false,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("creates a discount variant with a negative delta", async () => {
    renderVariantForm();

    fireEvent.change(screen.getByLabelText(formDictionary.name.label), {
      target: { value: "تخفیف" },
    });
    fireEvent.change(
      screen.getByLabelText(formDictionary.priceDelta.label),
      { target: { value: "-25" } }
    );
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(createItemVariant).toHaveBeenCalledWith(ITEM_ID, {
        name: "تخفیف",
        priceDelta: -2500,
        isDefault: false,
      });
    });
  });

  it("edits the given variant in edit mode", async () => {
    renderVariantForm({ variant: testVariant });

    const nameField = screen.getByLabelText(formDictionary.name.label);
    fireEvent.change(nameField, { target: { value: "اندازه خیلی بزرگ" } });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.edit })
    );

    await waitFor(() => {
      expect(updateItemVariant).toHaveBeenCalledWith(
        ITEM_ID,
        testVariant.id,
        {
          name: "اندازه خیلی بزرگ",
          priceDelta: 50000,
          isDefault: false,
        }
      );
    });
    expect(createItemVariant).not.toHaveBeenCalled();
  });

  it("maps a 409 on create to the name-conflict message", async () => {
    renderVariantForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(formDictionary.name.label), {
      target: { value: "اندازه بزرگ" },
    });
    fireEvent.change(
      screen.getByLabelText(formDictionary.priceDelta.label),
      { target: { value: "0" } }
    );
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(screen.getByText(toasts.errors.nameConflict)).toBeInTheDocument();
    });
  });

  it("maps a 409 on update to the default-conflict message", async () => {
    renderVariantForm({ variant: testVariant, errorStatus: 409 });

    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.edit })
    );

    await waitFor(() => {
      expect(
        screen.getByText(toasts.errors.defaultConflict)
      ).toBeInTheDocument();
    });
  });

  it("maps a 403 to the forbidden message", async () => {
    renderVariantForm({ errorStatus: 403 });

    fireEvent.change(screen.getByLabelText(formDictionary.name.label), {
      target: { value: "اندازه بزرگ" },
    });
    fireEvent.change(
      screen.getByLabelText(formDictionary.priceDelta.label),
      { target: { value: "0" } }
    );
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(screen.getByText(toasts.errors.forbidden)).toBeInTheDocument();
    });
  });
});
