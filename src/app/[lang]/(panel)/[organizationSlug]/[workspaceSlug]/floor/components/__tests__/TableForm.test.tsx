import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import floorFa from "@/internalization/dictionaries/floor/fa.json";

vi.mock("../../services/floor-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/floor-service")
    >();

  return {
    ...actual,
    createTable: vi.fn(),
    updateTable: vi.fn(),
  };
});

import {
  createTable,
  updateTable,
} from "../../services/floor-service";
import type { FloorSection } from "../../schemas/floor-section-schema";
import type { FloorTable } from "../../schemas/floor-table-schema";
import { TableForm } from "../TableForm";

const dictionary = floorFa.tables;
const messages = dictionary.form.messages;

const testSection: FloorSection = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "سالن اصلی",
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testTable: FloorTable = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  sectionId: testSection.id,
  name: "میز ۱۰۱",
  seatCount: 4,
  state: "free",
  posX: 0,
  posY: 0,
  mergedIntoId: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  table?: FloorTable | null;
  sections?: FloorSection[];
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404 | 400;
};

function renderTableForm({
  table = null,
  sections = [testSection],
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createTable).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateTable).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createTable).mockResolvedValue({ table: testTable });
    vi.mocked(updateTable).mockResolvedValue({ table: testTable });
  }

  render(
    <QueryClientProvider client={queryClient}>
      <TableForm
        table={table}
        sections={sections}
        dictionary={dictionary}
        onSuccess={onSuccess}
      />
      <Toaster />
    </QueryClientProvider>
  );

  return { onSuccess };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TableForm", () => {
  it("renders the name, seat count and section fields in create mode", () => {
    renderTableForm();

    expect(
      screen.getByLabelText(dictionary.form.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.seatCount.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.section.label)
    ).toBeInTheDocument();
  });

  it("rejects an empty name with the localized message and never calls the service", async () => {
    const { onSuccess } = renderTableForm();

    // The confirm button stays disabled while the form is pristine.
    const submitButton = screen.getByRole("button", {
      name: dictionary.form.submitLabel.create,
    });
    expect(submitButton).toBeDisabled();

    // Dirtying the form through the seat count enables the confirm button,
    // so an empty-name submit still reaches validation.
    fireEvent.change(screen.getByLabelText(dictionary.form.seatCount.label), {
      target: { value: "4" },
    });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(messages.nameRequired)).toBeInTheDocument();
    });

    expect(createTable).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("rejects a zero seat count with the localized message", async () => {
    renderTableForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "میز ۱۰۲" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.seatCount.label), {
      target: { value: "0" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.form.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(screen.getByText(messages.seatCountInvalid)).toBeInTheDocument();
    });

    expect(createTable).not.toHaveBeenCalled();
  });

  it("creates a table with a null section when none is selected", async () => {
    const { onSuccess } = renderTableForm({ sections: [] });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "میز ۱۰۲" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.seatCount.label), {
      target: { value: "4" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.form.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(createTable).toHaveBeenCalledWith({
        name: "میز ۱۰۲",
        seatCount: 4,
        sectionId: null,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("updates the given table keeping its section assignment", async () => {
    renderTableForm({ table: testTable });

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    fireEvent.change(nameField, { target: { value: "میز ۱۰۱ شمالی" } });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.form.submitLabel.edit,
      })
    );

    await waitFor(() => {
      expect(updateTable).toHaveBeenCalledWith(testTable.id, {
        name: "میز ۱۰۱ شمالی",
        seatCount: testTable.seatCount,
        sectionId: testTable.sectionId,
      });
    });
    expect(createTable).not.toHaveBeenCalled();
  });

  it("shows the name conflict toast on a 409 response", async () => {
    renderTableForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "میز ۱۰۲" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.seatCount.label), {
      target: { value: "4" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.form.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.nameConflict)
      ).toBeInTheDocument();
    });
  });
});
