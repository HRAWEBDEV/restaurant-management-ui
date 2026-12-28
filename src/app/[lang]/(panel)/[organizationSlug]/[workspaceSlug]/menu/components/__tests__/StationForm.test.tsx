import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";

import menuFa from "@/internalization/dictionaries/menu/fa.json";

vi.mock("../../services/catalog-station-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-station-service")
    >();

  return {
    ...actual,
    createStation: vi.fn(),
    updateStation: vi.fn(),
  };
});

import {
  CATALOG_STATIONS_PATH,
  createStation,
  updateStation,
} from "../../services/catalog-station-service";
import type { CatalogStation } from "../../schemas/catalog-station-schema";
import { StationForm } from "../StationForm";

const dictionary = menuFa.stations;
const messages = dictionary.form.messages;

const testStation: CatalogStation = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "آشپزخانه گرم",
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  station?: CatalogStation | null;
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 409 | 403 | 404 | 400;
};

function renderStationForm({
  station = null,
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData(
    [CATALOG_STATIONS_PATH],
    { stations: [testStation] }
  );

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createStation).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateStation).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createStation).mockResolvedValue({ station: testStation });
    vi.mocked(updateStation).mockResolvedValue({ station: testStation });
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <StationForm
        station={station}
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

describe("StationForm", () => {
  it("renders the name field in create mode", () => {
    renderStationForm();

    expect(
      screen.getByLabelText(dictionary.form.name.label)
    ).toBeInTheDocument();
  });

  it("rejects a too-long name with the localized message and never calls the service", async () => {
    const { onSuccess } = renderStationForm();

    // The confirm button stays disabled while the form is pristine; a
    // too-long name dirties the form while staying invalid, so the submit
    // reaches validation. (An empty name can never be dirty, so the button
    // simply stays disabled for it.)
    const nameField = screen.getByLabelText(dictionary.form.name.label);
    const submitButton = screen.getByRole("button", {
      name: dictionary.form.submitLabel.create,
    });
    expect(submitButton).toBeDisabled();

    fireEvent.change(nameField, { target: { value: "ا".repeat(101) } });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(messages.nameTooLong)).toBeInTheDocument();
    });

    expect(createStation).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("creates a station", async () => {
    const { onSuccess } = renderStationForm();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "گریل" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createStation).toHaveBeenCalledWith({ name: "گریل" });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("closes after save when the close-after-save switch is on (default)", async () => {
    const { onSuccess } = renderStationForm();

    expect(
      screen.getByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).toBeChecked();

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "گریل" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("keeps the form open with a cleared name and refocuses the name when close-after-save is off", async () => {
    const { onSuccess } = renderStationForm();

    const switchInput = screen.getByRole("switch", {
      name: dictionary.form.closeAfterSave.label,
    });
    expect(switchInput).toBeChecked();
    fireEvent.click(switchInput);

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "گریل" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.create })
    );

    await waitFor(() => {
      expect(createStation).toHaveBeenCalledWith({ name: "گریل" });
    });

    // Batch entry: the dialog stays open (no onSuccess), the name clears
    // for the next station.
    expect(onSuccess).not.toHaveBeenCalled();

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    await waitFor(() => {
      expect(nameField).toHaveFocus();
    });
    expect(nameField).toHaveValue("");
  });

  it("does not render the close-after-save switch in edit mode", () => {
    renderStationForm({ station: testStation });

    expect(
      screen.queryByRole("switch", {
        name: dictionary.form.closeAfterSave.label,
      })
    ).not.toBeInTheDocument();
  });

  it("updates the given station in edit mode", async () => {
    renderStationForm({ station: testStation });

    const nameField = screen.getByLabelText(dictionary.form.name.label);
    fireEvent.change(nameField, { target: { value: "آشپزخانه داغ" } });
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.form.submitLabel.edit })
    );

    await waitFor(() => {
      expect(updateStation).toHaveBeenCalledWith(testStation.id, {
        name: "آشپزخانه داغ",
      });
    });
    expect(createStation).not.toHaveBeenCalled();
  });

  it("shows the name conflict toast on a 409 response", async () => {
    renderStationForm({ errorStatus: 409 });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "گریل" },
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
    renderStationForm({ errorStatus: 403 });

    fireEvent.change(screen.getByLabelText(dictionary.form.name.label), {
      target: { value: "گریل" },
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
