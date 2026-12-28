import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import menuFa from "@/internalization/dictionaries/menu/fa.json";

vi.mock("../../services/catalog-category-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-category-service")
    >();

  return {
    ...actual,
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
  };
});

import {
  CATALOG_CATEGORIES_PATH,
  createCategory,
  updateCategory,
} from "../../services/catalog-category-service";
import type { CatalogCategory } from "../../schemas/catalog-category-schema";
import { CategoryForm } from "../CategoryForm";

const dictionary = menuFa.categories;
const messages = dictionary.form.messages;

const testCategory: CatalogCategory = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "پیش‌غذا",
  description: null,
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  category?: CatalogCategory | null;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404 | 400;
};

function renderCategoryForm({
  category = null,
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData(
    [CATALOG_CATEGORIES_PATH],
    { categories: [testCategory] }
  );

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createCategory).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateCategory).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createCategory).mockResolvedValue({ category: testCategory });
    vi.mocked(updateCategory).mockResolvedValue({ category: testCategory });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <CategoryForm
        category={category}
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

describe("CategoryForm", () => {
  it("renders the name and description fields in create mode", () => {
    renderCategoryForm();

    expect(
      screen.getByLabelText(dictionary.form.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.description.label)
    ).toBeInTheDocument();
  });

  it("rejects an empty name with the localized message and never calls the service", async () => {
    const { onSuccess } = renderCategoryForm();

    // The confirm button stays disabled while the form is pristine.
    const submitButton = screen.getByRole("button", {
      name: dictionary.form.submitLabel.create,
    });
    expect(submitButton).toBeDisabled();

    // Dirtying the form through the optional description enables the
    // confirm button, so an empty-name submit still reaches validation.
    fireEvent.change(screen.getByLabelText(dictionary.form.description.label), {
      target: { value: "x" },
    });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(messages.nameRequired)).toBeInTheDocument();
    });

    expect(createCategory).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("creates a category with a null description when cleared", async () => {
    const { onSuccess } = renderCategoryForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "نوشیدنی" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createCategory).toHaveBeenCalledWith({
        name: "نوشیدنی",
        description: null,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("closes after save when the close-after-save switch is on (default)", async () => {
    const { onSuccess } = renderCategoryForm();

    expect(
      screen.getByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).toBeChecked();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "نوشیدنی" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("keeps the form open with cleared fields and refocuses the name when close-after-save is off", async () => {
    const { onSuccess } = renderCategoryForm();

    const switchInput = screen.getByRole("switch", {
      name: dictionary.form.closeAfterSave.label,
    });
    expect(switchInput).toBeChecked();
    fireEvent.click(switchInput);

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "نوشیدنی" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.description.label), {
      target: { value: "نوشیدنی‌های سرد" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createCategory).toHaveBeenCalledWith({
        name: "نوشیدنی",
        description: "نوشیدنی‌های سرد",
      });
    });

    // Batch entry: the dialog stays open (no onSuccess), the name and
    // description clear for the next category.
    expect(onSuccess).not.toHaveBeenCalled();

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    await waitFor(() => {
      expect(nameField).toHaveFocus();
    });
    expect(nameField).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.description.label)
    ).toHaveValue("");
  });

  it("does not render the close-after-save switch in edit mode", () => {
    renderCategoryForm({ category: testCategory });

    expect(
      screen.queryByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).not.toBeInTheDocument();
  });

  it("updates the given category in edit mode", async () => {
    renderCategoryForm({ category: testCategory });

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    fireEvent.change(nameField, { target: { value: "پیش‌غذای سرد" } });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.edit })
    );

    await waitFor(() => {
      expect(updateCategory).toHaveBeenCalledWith(testCategory.id, {
        name: "پیش‌غذای سرد",
        description: null,
      });
    });
    expect(createCategory).not.toHaveBeenCalled();
  });

  it("shows the name conflict toast on a 409 response", async () => {
    renderCategoryForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "نوشیدنی" },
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
});
