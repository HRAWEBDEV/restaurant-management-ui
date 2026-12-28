import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock("../../services/inventory-conversion-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-conversion-service")
    >();

  return {
    ...actual,
    createConversion: vi.fn(),
  };
});

import {
  INVENTORY_CONVERSIONS_PATH,
  createConversion,
} from "../../services/inventory-conversion-service";
import type { InventoryConversion } from "../../schemas/inventory-conversion-schema";
import { ConversionForm } from "../ConversionForm";

const dictionary = inventoryFa.conversions;
const messages = dictionary.form.messages;

const testConversion: InventoryConversion = {
  id: "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  fromUnit: "کیلوگرم",
  toUnit: "گرم",
  factor: 1000,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 400 | 403 | 409;
};

function renderConversionForm({ errorStatus }: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData([INVENTORY_CONVERSIONS_PATH], {
    conversions: [testConversion],
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createConversion).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createConversion).mockResolvedValue({
      conversion: testConversion,
    });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <ConversionForm dictionary={dictionary} onSuccess={onSuccess} />
      <Toaster />
    </QueryClientProvider>
  );

  return { onSuccess, view };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ConversionForm", () => {
  it("renders the from/to/factor fields", () => {
    renderConversionForm();

    expect(
      screen.getByLabelText(dictionary.form.fromUnit.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.toUnit.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.factor.label)
    ).toBeInTheDocument();
  });

  it("rejects a non-positive factor with the localized message and never calls the service", async () => {
    const { onSuccess } = renderConversionForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.fromUnit.label), {
      target: { value: "کیلوگرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.toUnit.label), {
      target: { value: "گرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.factor.label), {
      target: { value: "0" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(screen.getByText(messages.factorPositive)).toBeInTheDocument();
    });

    expect(createConversion).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("creates a conversion with a trimmed, numeric factor", async () => {
    const { onSuccess } = renderConversionForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.fromUnit.label), {
      target: { value: " کیلوگرم " },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.toUnit.label), {
      target: { value: "گرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.factor.label), {
      target: { value: "1000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createConversion).toHaveBeenCalledWith({
        fromUnit: "کیلوگرم",
        toUnit: "گرم",
        factor: 1000,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("closes after save when the close-after-save switch is on (default)", async () => {
    const { onSuccess } = renderConversionForm();

    expect(
      screen.getByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).toBeChecked();

    fireEvent.change(screen.getByLabelText(dictionary.form.fromUnit.label), {
      target: { value: "کیلوگرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.toUnit.label), {
      target: { value: "گرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.factor.label), {
      target: { value: "1000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("keeps the form open with cleared fields and refocuses the from-unit when close-after-save is off", async () => {
    const { onSuccess } = renderConversionForm();

    const switchInput = screen.getByRole("switch", {
      name: dictionary.form.closeAfterSave.label,
    });
    expect(switchInput).toBeChecked();
    fireEvent.click(switchInput);

    fireEvent.change(screen.getByLabelText(dictionary.form.fromUnit.label), {
      target: { value: "کیلوگرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.toUnit.label), {
      target: { value: "گرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.factor.label), {
      target: { value: "1000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createConversion).toHaveBeenCalledWith({
        fromUnit: "کیلوگرم",
        toUnit: "گرم",
        factor: 1000,
      });
    });

    // Batch entry: the dialog stays open (no onSuccess), the units and
    // factor clear for the next conversion.
    expect(onSuccess).not.toHaveBeenCalled();

    const fromUnitField = screen.getByLabelText(dictionary.form.fromUnit.label);
    await waitFor(() => {
      expect(fromUnitField).toHaveFocus();
    });
    expect(fromUnitField).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.toUnit.label)
    ).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.factor.label)
    ).toHaveValue("");
  });

  it("shows the duplicate-pair toast on a 409 response", async () => {
    renderConversionForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(dictionary.form.fromUnit.label), {
      target: { value: "کیلوگرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.toUnit.label), {
      target: { value: "گرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.factor.label), {
      target: { value: "500" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.duplicatePair)
      ).toBeInTheDocument();
    });
  });

  it("shows the self-pair toast on a 400 response", async () => {
    renderConversionForm({ errorStatus: 400 });

    fireEvent.change(screen.getByLabelText(dictionary.form.fromUnit.label), {
      target: { value: "گرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.toUnit.label), {
      target: { value: "گرم" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.factor.label), {
      target: { value: "1" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.selfPair)
      ).toBeInTheDocument();
    });
  });
});
