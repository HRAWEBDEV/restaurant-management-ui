import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import inventoryFa from "@/internalization/dictionaries/inventory/fa.json";

vi.mock("../../services/inventory-supplier-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/inventory-supplier-service")
    >();

  return {
    ...actual,
    createSupplier: vi.fn(),
    updateSupplier: vi.fn(),
  };
});

import {
  createSupplier,
  updateSupplier,
} from "../../services/inventory-supplier-service";
import type { InventorySupplier } from "../../schemas/inventory-supplier-schema";
import { SupplierForm } from "../SupplierForm";

const dictionary = inventoryFa.suppliers;
const messages = dictionary.form.messages;

const testSupplier: InventorySupplier = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "خواربار مرکزی",
  email: "info@example.com",
  phone: "02112345678",
  notes: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  supplier?: InventorySupplier | null;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404 | 400;
};

function renderSupplierForm({
  supplier = null,
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createSupplier).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateSupplier).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createSupplier).mockResolvedValue({ supplier: testSupplier });
    vi.mocked(updateSupplier).mockResolvedValue({ supplier: testSupplier });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <SupplierForm supplier={supplier} dictionary={dictionary} onSuccess={onSuccess} />
      <Toaster />
    </QueryClientProvider>
  );

  return { onSuccess, view };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SupplierForm", () => {
  it("renders the form fields in create mode", () => {
    renderSupplierForm();

    expect(
      screen.getByLabelText(dictionary.form.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.email.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.phone.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.notes.label)
    ).toBeInTheDocument();
  });

  it("rejects an invalid email with the localized message and never calls the service", async () => {
    const { onSuccess } = renderSupplierForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "خواربار شمال" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.email.label), {
      target: { value: "not-an-email" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(screen.getByText(messages.emailInvalid)).toBeInTheDocument();
    });

    expect(createSupplier).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("creates a supplier with empty optional fields sent as null", async () => {
    const { onSuccess } = renderSupplierForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "خواربار شمال" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createSupplier).toHaveBeenCalledWith({
        name: "خواربار شمال",
        email: null,
        phone: null,
        notes: null,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
    expect(updateSupplier).not.toHaveBeenCalled();
  });

  it("closes after save when the close-after-save switch is on (default)", async () => {
    const { onSuccess } = renderSupplierForm();

    expect(
      screen.getByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).toBeChecked();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "خواربار شمال" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("keeps the form open with cleared fields and refocuses the name when close-after-save is off", async () => {
    const { onSuccess } = renderSupplierForm();

    const switchInput = screen.getByRole("switch", {
      name: dictionary.form.closeAfterSave.label,
    });
    expect(switchInput).toBeChecked();
    fireEvent.click(switchInput);

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "خواربار شمال" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.email.label), {
      target: { value: "north@example.com" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.phone.label), {
      target: { value: "02198765432" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.notes.label), {
      target: { value: "تحویل شنبه‌ها" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createSupplier).toHaveBeenCalledWith({
        name: "خواربار شمال",
        email: "north@example.com",
        phone: "02198765432",
        notes: "تحویل شنبه‌ها",
      });
    });

    // Batch entry: the dialog stays open (no onSuccess), the name and
    // contact details clear for the next supplier.
    expect(onSuccess).not.toHaveBeenCalled();

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    await waitFor(() => {
      expect(nameField).toHaveFocus();
    });
    expect(nameField).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.email.label)
    ).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.phone.label)
    ).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.notes.label)
    ).toHaveValue("");
  });

  it("does not render the close-after-save switch in edit mode", () => {
    renderSupplierForm({ supplier: testSupplier });

    expect(
      screen.queryByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).not.toBeInTheDocument();
  });

  it("updates the given supplier in edit mode", async () => {
    renderSupplierForm({ supplier: testSupplier });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "خواربار مرکزی جدید" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.edit })
    );

    await waitFor(() => {
      expect(updateSupplier).toHaveBeenCalledWith(testSupplier.id, {
        name: "خواربار مرکزی جدید",
        email: "info@example.com",
        phone: "02112345678",
        notes: null,
      });
    });
    expect(createSupplier).not.toHaveBeenCalled();
  });

  it("shows the name-conflict toast on a 409 response", async () => {
    renderSupplierForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "خواربار شمال" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.nameConflict)
      ).toBeInTheDocument();
    });
  });

  it("shows the forbidden toast on a 403 response", async () => {
    renderSupplierForm({ errorStatus: 403 });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "خواربار شمال" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.forbidden)
      ).toBeInTheDocument();
    });
  });
});
