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
    createSection: vi.fn(),
    updateSection: vi.fn(),
  };
});

import {
  createSection,
  updateSection,
} from "../../services/floor-service";
import type { FloorSection } from "../../schemas/floor-section-schema";
import { SectionForm } from "../SectionForm";

const dictionary = floorFa.sections;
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

type RenderFormProps = {
  section?: FloorSection | null;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404 | 400;
};

function renderSectionForm({
  section = null,
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createSection).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateSection).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createSection).mockResolvedValue({ section: testSection });
    vi.mocked(updateSection).mockResolvedValue({ section: testSection });
  }

  render(
    <QueryClientProvider client={queryClient}>
      <SectionForm
        section={section}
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

describe("SectionForm", () => {
  it("renders the name and position fields in create mode", () => {
    renderSectionForm();

    expect(
      screen.getByLabelText(dictionary.form.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.position.label)
    ).toBeInTheDocument();
  });

  it("rejects an empty name with the localized message and never calls the service", async () => {
    const { onSuccess } = renderSectionForm();

    // The confirm button stays disabled while the form is pristine.
    const submitButton = screen.getByRole("button", {
      name: dictionary.form.submitLabel.create,
    });
    expect(submitButton).toBeDisabled();

    // Dirtying the form through the optional position enables the confirm
    // button, so an empty-name submit still reaches validation.
    fireEvent.change(screen.getByLabelText(dictionary.form.position.label), {
      target: { value: "1" },
    });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(messages.nameRequired)).toBeInTheDocument();
    });

    expect(createSection).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("creates a section without a position when the field is left empty", async () => {
    const { onSuccess } = renderSectionForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "تراس" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.form.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(createSection).toHaveBeenCalledWith({ name: "تراس" });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("closes after save when the close-after-save switch is on (default)", async () => {
    const { onSuccess } = renderSectionForm();

    expect(
      screen.getByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).toBeChecked();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "تراس" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.form.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("keeps the form open with cleared name and order and refocuses the name when close-after-save is off", async () => {
    const { onSuccess } = renderSectionForm();

    const switchInput = screen.getByRole("switch", {
      name: dictionary.form.closeAfterSave.label,
    });
    expect(switchInput).toBeChecked();
    fireEvent.click(switchInput);

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "تراس" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.position.label), {
      target: { value: "2" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.form.submitLabel.create,
      })
    );

    await waitFor(() => {
      expect(createSection).toHaveBeenCalledWith({
        name: "تراس",
        position: 2,
      });
    });

    // Batch entry: the dialog stays open (no onSuccess), the name and order
    // clear for the next section.
    expect(onSuccess).not.toHaveBeenCalled();

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    await waitFor(() => {
      expect(nameField).toHaveFocus();
    });
    expect(nameField).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.position.label)
    ).toHaveValue(null);
  });

  it("does not render the close-after-save switch in edit mode", () => {
    renderSectionForm({ section: testSection });

    expect(
      screen.queryByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).not.toBeInTheDocument();
  });

  it("updates the given section in edit mode", async () => {
    renderSectionForm({ section: testSection });

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    fireEvent.change(nameField, { target: { value: "سالن اصلی شرقی" } });
    fireEvent.click(
      screen.getByRole("button", {
        name: dictionary.form.submitLabel.edit,
      })
    );

    await waitFor(() => {
      expect(updateSection).toHaveBeenCalledWith(testSection.id, {
        name: "سالن اصلی شرقی",
        position: testSection.position,
      });
    });
    expect(createSection).not.toHaveBeenCalled();
  });

  it("shows the name conflict toast on a 409 response", async () => {
    renderSectionForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "تراس" },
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
