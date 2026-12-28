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
    createMenuItem: vi.fn(),
    updateMenuItem: vi.fn(),
    updateMenuItemImage: vi.fn(),
    deleteMenuItemImage: vi.fn(),
  };
});

vi.mock("../../services/catalog-category-service", () => ({
  CATALOG_CATEGORIES_PATH: "/v1/workspace/catalog/categories",
  getCategories: vi.fn().mockResolvedValue({ categories: [] }),
}));

vi.mock("../../services/catalog-settings-service", () => ({
  CATALOG_TAX_CLASSES_PATH: "/v1/workspace/catalog/tax-classes",
  CATALOG_STATIONS_PATH: "/v1/workspace/catalog/stations",
  getTaxClasses: vi.fn().mockResolvedValue({ taxClasses: [] }),
  getStations: vi.fn().mockResolvedValue({ stations: [] }),
}));

import {
  createMenuItem,
  deleteMenuItemImage,
  updateMenuItem,
  updateMenuItemImage,
} from "../../services/catalog-item-service";
import type {
  GetMenuItemResponse,
  GetMenuItemsResponse,
} from "../../services/catalog-item-service";
import type { MenuItem } from "../../schemas/catalog-item-schema";
import { ItemForm } from "../ItemForm";

const dictionary = menuFa.items;
const messages = dictionary.form.messages;

const testItem: MenuItem = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  categoryId: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  name: "چلوکباب",
  description: null,
  image: null,
  basePrice: 125000,
  taxClassId: null,
  stationId: null,
  isActive: true,
  isSoldOut: false,
  soldOutUntil: null,
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testItemWithImage: MenuItem = {
  ...testItem,
  image: "workspaces/x/items/bruschetta.png",
};

type RenderFormProps = {
  item?: MenuItem | null;
  /** Reject the create/update mutation with an axios error of this status. */
  errorStatus?: 400 | 403 | 404;
};

function renderItemForm({ item = null, errorStatus }: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    const rejection = Object.assign(new Error(String(errorStatus)), {
      isAxiosError: true,
      response: { status: errorStatus },
    });

    vi.mocked(createMenuItem).mockRejectedValue(rejection);
    vi.mocked(updateMenuItem).mockRejectedValue(rejection);
  } else {
    const created: GetMenuItemResponse = { item: testItem };
    const listed: GetMenuItemsResponse = { items: [testItem], total: 1 };

    vi.mocked(createMenuItem).mockResolvedValue(
      created as Awaited<ReturnType<typeof createMenuItem>>
    );
    vi.mocked(updateMenuItem).mockResolvedValue(
      created as Awaited<ReturnType<typeof updateMenuItem>>
    );
    vi.mocked(updateMenuItemImage).mockResolvedValue(
      listed as unknown as Awaited<ReturnType<typeof updateMenuItemImage>>
    );
    vi.mocked(deleteMenuItemImage).mockResolvedValue(
      listed as unknown as Awaited<ReturnType<typeof deleteMenuItemImage>>
    );
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <ItemForm
        item={item}
        dictionary={dictionary}
        workspaceCurrency="IRR"
        workspaceMinorUnits={2}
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

describe("ItemForm", () => {
  it("renders every field in create mode", () => {
    renderItemForm();

    expect(
      screen.getByLabelText(dictionary.form.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.description.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.price.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.category.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.taxClass.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.station.label)
    ).toBeInTheDocument();
  });

  it("hides the image upload in create mode and shows it in edit mode", () => {
    const { view } = renderItemForm();

    expect(screen.queryByLabelText(dictionary.form.image.label)).toBeNull();

    view.unmount();

    renderItemForm({ item: testItem });

    expect(
      screen.getByLabelText(dictionary.form.image.label)
    ).toBeInTheDocument();
  });

  it("rejects an empty form with the localized messages and never calls the service", async () => {
    const { onSuccess } = renderItemForm();

    // The confirm button stays disabled while the form is pristine.
    const submitButton = screen.getByRole("button", {
      name: dictionary.form.submitLabel.create,
    });
    expect(submitButton).toBeDisabled();

    // Dirtying the form through the optional description enables the
    // confirm button, so an empty submit still reaches validation.
    fireEvent.change(screen.getByLabelText(dictionary.form.description.label), {
      target: { value: "x" },
    });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(messages.nameRequired)).toBeInTheDocument();
      expect(screen.getByText(messages.priceRequired)).toBeInTheDocument();
    });

    expect(createMenuItem).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("filters non-numeric characters out of the price input", async () => {
    renderItemForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.price.label), {
      target: { value: "12.5abc" },
    });

    // NumericFormat keeps the numeric part and shows the workspace currency.
    expect(
      screen.getByLabelText(dictionary.form.price.label) as HTMLInputElement
    ).toHaveValue("12.5 IRR");
    expect(screen.queryByText(messages.priceInvalid)).toBeNull();
    expect(createMenuItem).not.toHaveBeenCalled();
  });

  it("creates an item and converts the major-unit price into minor units", async () => {
    const { onSuccess } = renderItemForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "چلوکباب" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.price.label), {
      target: { value: "1250.00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createMenuItem).toHaveBeenCalledWith({
        name: "چلوکباب",
        description: null,
        categoryId: null,
        basePrice: 125000,
        taxClassId: null,
        stationId: null,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("closes after save when the close-after-save switch is on (default)", async () => {
    const { onSuccess } = renderItemForm();

    expect(
      screen.getByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).toBeChecked();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "چلوکباب" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.price.label), {
      target: { value: "1250.00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("keeps the form open with cleared fields and refocuses the name when close-after-save is off", async () => {
    const { onSuccess } = renderItemForm();

    const switchInput = screen.getByRole("switch", {
      name: dictionary.form.closeAfterSave.label,
    });
    expect(switchInput).toBeChecked();
    fireEvent.click(switchInput);

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "چلوکباب" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.description.label), {
      target: { value: "با برنج ایرانی" },
    });
    fireEvent.change(screen.getByLabelText(dictionary.form.price.label), {
      target: { value: "1250.00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createMenuItem).toHaveBeenCalledWith({
        name: "چلوکباب",
        description: "با برنج ایرانی",
        categoryId: null,
        basePrice: 125000,
        taxClassId: null,
        stationId: null,
      });
    });

    // Batch entry: the dialog stays open (no onSuccess), the name,
    // description and price clear for the next item.
    expect(onSuccess).not.toHaveBeenCalled();

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    await waitFor(() => {
      expect(nameField).toHaveFocus();
    });
    expect(nameField).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.description.label)
    ).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.price.label) as HTMLInputElement
    ).toHaveValue("");
  });

  it("does not render the close-after-save switch in edit mode", () => {
    renderItemForm({ item: testItem });

    expect(
      screen.queryByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).not.toBeInTheDocument();
  });

  it("edits the given item in edit mode", async () => {
    renderItemForm({ item: testItem });

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    fireEvent.change(nameField, { target: { value: "چلوکباب سلطانی" } });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.edit })
    );

    await waitFor(() => {
      expect(updateMenuItem).toHaveBeenCalledWith(testItem.id, {
        name: "چلوکباب سلطانی",
        description: null,
        categoryId: testItem.categoryId,
        basePrice: 125000,
        taxClassId: null,
        stationId: null,
      });
    });
    expect(createMenuItem).not.toHaveBeenCalled();
  });

  it("uploads a supported image file from the edit form", async () => {
    renderItemForm({ item: testItem });

    const file = new File(["x"], "a.png", { type: "image/png" });
    const input = screen.getByLabelText(
      dictionary.form.image.label
    ) as HTMLInputElement;

    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(updateMenuItemImage).toHaveBeenCalledWith(testItem.id, file);
    });
  });

  it("rejects an unsupported image file with the localized message", async () => {
    renderItemForm({ item: testItem });

    const file = new File(["x"], "a.gif", { type: "image/gif" });
    const input = screen.getByLabelText(
      dictionary.form.image.label
    ) as HTMLInputElement;

    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.invalidImage)
      ).toBeInTheDocument();
    });

    expect(updateMenuItemImage).not.toHaveBeenCalled();
  });

  it("hides the remove button when the item has no image", () => {
    renderItemForm({ item: testItem });

    expect(
      screen.queryByRole("button", { name: dictionary.form.image.remove })
    ).toBeNull();
  });

  it("asks for confirmation before removing and never calls the service on cancel", async () => {
    renderItemForm({ item: testItemWithImage });

    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.image.remove })
    );

    const removeConfirm = dictionary.form.image.removeConfirm;
    expect(await screen.findByText(removeConfirm.title)).toBeInTheDocument();
    expect(deleteMenuItemImage).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: removeConfirm.cancel })
    );

    await waitFor(() => {
      expect(
        screen.queryByText(removeConfirm.title)
      ).not.toBeInTheDocument();
    });
    expect(deleteMenuItemImage).not.toHaveBeenCalled();
  });

  it("removes the item image after confirming the dialog", async () => {
    renderItemForm({ item: testItemWithImage });

    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.image.remove })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.form.image.removeConfirm.confirm,
      })
    );

    await waitFor(() => {
      expect(deleteMenuItemImage).toHaveBeenCalledWith(testItemWithImage.id);
      expect(
        screen.getByText(dictionary.toasts.imageDeleted)
      ).toBeInTheDocument();
    });
  });

  it("rejects removing a missing item's image with the localized message", async () => {
    renderItemForm({ item: testItemWithImage });

    // Set after the render: renderItemForm stubs the delete with a
    // resolved value, and the mutation reads the mock at mutate time.
    const rejection = Object.assign(new Error("404"), {
      isAxiosError: true,
      response: { status: 404 },
    });
    vi.mocked(deleteMenuItemImage).mockRejectedValue(rejection);

    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.image.remove })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.form.image.removeConfirm.confirm,
      })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.notFound)
      ).toBeInTheDocument();
    });
  });
});
