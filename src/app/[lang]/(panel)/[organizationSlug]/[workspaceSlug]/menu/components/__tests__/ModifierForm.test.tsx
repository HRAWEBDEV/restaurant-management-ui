import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import menuFa from "@/internalization/dictionaries/menu/fa.json";

vi.mock("../../services/catalog-modifier-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-modifier-service")
    >();

  return {
    ...actual,
    createModifier: vi.fn(),
    updateModifier: vi.fn(),
  };
});

import {
  createModifier,
  getGroupModifiersPath,
  updateModifier,
} from "../../services/catalog-modifier-service";
import type {
  CatalogModifier,
  CatalogModifierGroup,
} from "../../schemas/catalog-modifier-schema";
import { ModifierForm } from "../ModifierForm";

const dictionary = menuFa.modifierGroups;
const messages = dictionary.modifierForm.messages;
const managerToasts = dictionary.manager.toasts;

const GROUP_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const testGroup: CatalogModifierGroup = {
  id: GROUP_ID,
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "سس‌ها",
  minSelects: 1,
  maxSelects: 3,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testModifier: CatalogModifier = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  modifierGroupId: GROUP_ID,
  name: "سس سویا",
  priceDelta: -150,
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  modifier?: CatalogModifier | null;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404 | 400;
};

function renderModifierForm({
  modifier = null,
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData([getGroupModifiersPath(GROUP_ID)], {
    modifiers: [testModifier],
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createModifier).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateModifier).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createModifier).mockResolvedValue({ modifier: testModifier });
    vi.mocked(updateModifier).mockResolvedValue({ modifier: testModifier });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <ModifierForm
        group={testGroup}
        modifier={modifier}
        currency="IRR"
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

describe("ModifierForm", () => {
  it("renders the name and price-delta fields in create mode", () => {
    renderModifierForm();

    expect(
      screen.getByLabelText(dictionary.modifierForm.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.modifierForm.priceDelta.label)
    ).toBeInTheDocument();
  });

  it("rejects an empty name with the localized message and never calls the service", async () => {
    const { onSuccess } = renderModifierForm();

    // The confirm button stays disabled while the form is pristine.
    const submitButton = screen.getByRole("button", {
      name: dictionary.modifierForm.submitLabel.create,
    });
    expect(submitButton).toBeDisabled();

    // Dirtying the form through the optional delta field enables the
    // confirm button, so an empty-name submit still reaches validation.
    fireEvent.change(
      screen.getByLabelText(dictionary.modifierForm.priceDelta.label),
      { target: { value: "1" } }
    );
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(messages.nameRequired)).toBeInTheDocument();
    });

    expect(createModifier).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("creates a modifier with the delta scaled to the workspace's minor units", async () => {
    const { onSuccess } = renderModifierForm();

    fireEvent.change(screen.getByLabelText(dictionary.modifierForm.name.label), {
      target: { value: "سس سیر" },
    });
    fireEvent.change(
      screen.getByLabelText(dictionary.modifierForm.priceDelta.label),
      { target: { value: "2.50" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.modifierForm.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(createModifier).toHaveBeenCalledWith(GROUP_ID, {
        name: "سس سیر",
        priceDelta: 250,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("accepts a negative delta and sends it signed", async () => {
    renderModifierForm();

    fireEvent.change(screen.getByLabelText(dictionary.modifierForm.name.label), {
      target: { value: "سس سیر" },
    });
    fireEvent.change(
      screen.getByLabelText(dictionary.modifierForm.priceDelta.label),
      { target: { value: "-1" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.modifierForm.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(createModifier).toHaveBeenCalledWith(GROUP_ID, {
        name: "سس سیر",
        priceDelta: -100,
      });
    });
  });

  it("drops non-numeric delta input without raising a validation error", async () => {
    renderModifierForm();

    fireEvent.change(screen.getByLabelText(dictionary.modifierForm.name.label), {
      target: { value: "سس سیر" },
    });
    fireEvent.change(
      screen.getByLabelText(dictionary.modifierForm.priceDelta.label),
      { target: { value: "abc" } }
    );

    // NumericFormat never lets non-numeric text through, so the field stays
    // empty and no service call happens.
    expect(
      screen.getByLabelText(dictionary.modifierForm.priceDelta.label) as HTMLInputElement
    ).toHaveValue("");
    expect(createModifier).not.toHaveBeenCalled();
  });

  it("prefills the stored delta in edit mode and updates the modifier", async () => {
    renderModifierForm({ modifier: testModifier });

    const nameField = screen.getByLabelText(
      dictionary.modifierForm.name.label
    ) as HTMLInputElement;
    expect(nameField).toHaveValue("سس سویا");

    // -150 minor units with minorUnits: 2 prefills as -1.50, shown with the
    // workspace currency inside the field.
    const deltaField = screen.getByLabelText(
      dictionary.modifierForm.priceDelta.label
    ) as HTMLInputElement;
    expect(deltaField).toHaveValue("-1.50 IRR");

    fireEvent.change(deltaField, { target: { value: "0" } });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.modifierForm.submitLabel.edit,
      })
    );

    await waitFor(() => {
      expect(updateModifier).toHaveBeenCalledWith(GROUP_ID, testModifier.id, {
        name: "سس سویا",
        priceDelta: 0,
      });
    });
    expect(createModifier).not.toHaveBeenCalled();
  });

  it("shows the name-conflict toast on a 409 response", async () => {
    renderModifierForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(dictionary.modifierForm.name.label), {
      target: { value: "سس سیر" },
    });
    fireEvent.change(
      screen.getByLabelText(dictionary.modifierForm.priceDelta.label),
      { target: { value: "0" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.modifierForm.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(
        screen.getByText(managerToasts.errors.nameConflict)
      ).toBeInTheDocument();
    });
  });
});
