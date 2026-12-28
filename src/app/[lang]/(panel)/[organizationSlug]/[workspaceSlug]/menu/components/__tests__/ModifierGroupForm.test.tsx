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
    createModifierGroup: vi.fn(),
    updateModifierGroup: vi.fn(),
  };
});

import {
  CATALOG_MODIFIER_GROUPS_PATH,
  createModifierGroup,
  updateModifierGroup,
} from "../../services/catalog-modifier-service";
import type { CatalogModifierGroup } from "../../schemas/catalog-modifier-schema";
import { ModifierGroupForm } from "../ModifierGroupForm";

const dictionary = menuFa.modifierGroups;
const messages = dictionary.form.messages;

const testGroup: CatalogModifierGroup = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "سس‌ها",
  minSelects: 1,
  maxSelects: 3,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  group?: CatalogModifierGroup | null;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404 | 400;
};

function renderGroupForm({ group = null, errorStatus }: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData([CATALOG_MODIFIER_GROUPS_PATH], {
    modifierGroups: [testGroup],
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createModifierGroup).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateModifierGroup).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createModifierGroup).mockResolvedValue({
      modifierGroup: testGroup,
    });
    vi.mocked(updateModifierGroup).mockResolvedValue({
      modifierGroup: testGroup,
    });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <ModifierGroupForm
        group={group}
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

describe("ModifierGroupForm", () => {
  it("renders the name and selection-rule fields in create mode", () => {
    renderGroupForm();

    expect(
      screen.getByLabelText(dictionary.form.name.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.minSelects.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(dictionary.form.maxSelects.label)
    ).toBeInTheDocument();
  });

  it("rejects an empty name with the localized message and never calls the service", async () => {
    const { onSuccess } = renderGroupForm();

    // The confirm button stays disabled while the form is pristine.
    const submitButton = screen.getByRole("button", {
      name: dictionary.form.submitLabel.create,
    });
    expect(submitButton).toBeDisabled();

    // Dirtying the form through an optional number field enables the
    // confirm button, so an empty-name submit still reaches validation.
    fireEvent.change(
      screen.getByLabelText(dictionary.form.minSelects.label),
      { target: { value: "1" } }
    );
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(messages.nameRequired)).toBeInTheDocument();
    });

    expect(createModifierGroup).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("sends an empty maxSelects as unlimited (null)", async () => {
    const { onSuccess } = renderGroupForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "سس‌ها" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createModifierGroup).toHaveBeenCalledWith({
        name: "سس‌ها",
        minSelects: 0,
        maxSelects: null,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("rejects a minimum above the maximum with the localized message", async () => {
    renderGroupForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "سس‌ها" },
    });
    fireEvent.change(
      screen.getByLabelText(dictionary.form.minSelects.label),
      { target: { value: "4" } }
    );
    fireEvent.change(
      screen.getByLabelText(dictionary.form.maxSelects.label),
      { target: { value: "3" } }
    );
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(screen.getByText(messages.minExceedsMax)).toBeInTheDocument();
    });

    expect(createModifierGroup).not.toHaveBeenCalled();
  });

  it("closes after save when the close-after-save switch is on (default)", async () => {
    const { onSuccess } = renderGroupForm();

    expect(
      screen.getByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).toBeChecked();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "سس‌ها" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("keeps the form open with cleared fields and refocuses the name when close-after-save is off", async () => {
    const { onSuccess } = renderGroupForm();

    const switchInput = screen.getByRole("switch", {
      name: dictionary.form.closeAfterSave.label,
    });
    expect(switchInput).toBeChecked();
    fireEvent.click(switchInput);

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "سس‌ها" },
    });
    fireEvent.change(
      screen.getByLabelText(dictionary.form.minSelects.label),
      { target: { value: "1" } }
    );
    fireEvent.change(
      screen.getByLabelText(dictionary.form.maxSelects.label),
      { target: { value: "3" } }
    );
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createModifierGroup).toHaveBeenCalledWith({
        name: "سس‌ها",
        minSelects: 1,
        maxSelects: 3,
      });
    });

    // Batch entry: the dialog stays open (no onSuccess), the name and
    // selection limits reset to the create defaults for the next group.
    expect(onSuccess).not.toHaveBeenCalled();

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    await waitFor(() => {
      expect(nameField).toHaveFocus();
    });
    expect(nameField).toHaveValue("");
    expect(
      screen.getByLabelText(dictionary.form.minSelects.label) as HTMLInputElement
    ).toHaveValue(0);
    expect(
      screen.getByLabelText(dictionary.form.maxSelects.label) as HTMLInputElement
    ).toHaveValue(null);
  });

  it("does not render the close-after-save switch in edit mode", () => {
    renderGroupForm({ group: testGroup });

    expect(
      screen.queryByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).not.toBeInTheDocument();
  });

  it("prefills the stored rules in edit mode and updates the group", async () => {
    renderGroupForm({ group: testGroup });

    const nameField = screen.getByLabelText(dictionary.form.name.label) as HTMLInputElement;
    expect(nameField).toHaveValue("سس‌ها");

    const minField = screen.getByLabelText(
      dictionary.form.minSelects.label
    ) as HTMLInputElement;
    expect(minField).toHaveValue(1);

    fireEvent.change(minField, { target: { value: "2" } });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.edit })
    );

    await waitFor(() => {
      expect(updateModifierGroup).toHaveBeenCalledWith(testGroup.id, {
        name: "سس‌ها",
        minSelects: 2,
        maxSelects: 3,
      });
    });
    expect(createModifierGroup).not.toHaveBeenCalled();
  });

  it("shows the conflict toast on a 409 response", async () => {
    renderGroupForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "سس‌ها" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.conflict)
      ).toBeInTheDocument();
    });
  });
});
