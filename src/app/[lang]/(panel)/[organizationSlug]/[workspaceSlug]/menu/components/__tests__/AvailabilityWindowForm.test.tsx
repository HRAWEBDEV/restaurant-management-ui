import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { DirectionProvider } from "@/components/ui/direction";
import { Toaster } from "@/components/ui/sonner";

import menuFa from "@/internalization/dictionaries/menu/fa.json";

vi.mock("../../services/catalog-item-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-item-service")
    >();

  return {
    ...actual,
    createAvailabilityWindow: vi.fn(),
  };
});

import {
  createAvailabilityWindow,
} from "../../services/catalog-item-service";
import type { GetAvailabilityWindowsResponse } from "../../services/catalog-item-service";
import { AvailabilityWindowForm } from "../AvailabilityWindowForm";

const dictionary = menuFa.items;
const formDictionary = dictionary.editor.availabilityForm;
const toasts = dictionary.editor.availability.toasts;

const ITEM_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const testWindow: GetAvailabilityWindowsResponse["windows"][number] = {
  id: "e3c9a4f2-0000-4000-8000-000000000003",
  menuItemId: ITEM_ID,
  daysOfWeek: [0, 5],
  startTime: "09:00",
  endTime: "23:00",
  effectiveFrom: null,
  effectiveUntil: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function renderWindowForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  vi.mocked(createAvailabilityWindow).mockResolvedValue({
    window: testWindow,
  } as Awaited<ReturnType<typeof createAvailabilityWindow>>);

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <AvailabilityWindowForm
            itemId={ITEM_ID}
            dictionary={dictionary}
            onSuccess={onSuccess}
          />
          <Toaster />
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  return { onSuccess, view };
}

function clickDay(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AvailabilityWindowForm", () => {
  it("renders the day buttons, time fields, and seasonal date fields", () => {
    renderWindowForm();

    expect(
      screen.getByRole("button", { name: dictionary.editor.availability.weekdays["0"] })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.startTime.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.endTime.label)
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: formDictionary.effectiveFrom.label })
        .length
    ).toBeGreaterThan(0);
  });

  it("rejects a submit with no selected day and never calls the service", async () => {
    const { onSuccess } = renderWindowForm();

    fireEvent.change(screen.getByLabelText(formDictionary.startTime.label), {
      target: { value: "09:00" },
    });
    fireEvent.change(screen.getByLabelText(formDictionary.endTime.label), {
      target: { value: "23:00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(formDictionary.messages.noDaySelected)
      ).toBeInTheDocument();
    });

    expect(createAvailabilityWindow).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("creates a window from the selected days and times", async () => {
    const { onSuccess } = renderWindowForm();

    clickDay(dictionary.editor.availability.weekdays["0"]);
    clickDay(dictionary.editor.availability.weekdays["5"]);
    fireEvent.change(screen.getByLabelText(formDictionary.startTime.label), {
      target: { value: "09:00" },
    });
    fireEvent.change(screen.getByLabelText(formDictionary.endTime.label), {
      target: { value: "23:00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(createAvailabilityWindow).toHaveBeenCalledWith(ITEM_ID, {
        daysOfWeek: [0, 5],
        startTime: "09:00",
        endTime: "23:00",
        effectiveFrom: null,
        effectiveUntil: null,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("rejects a zero-length window (start equals end) with the localized message", async () => {
    renderWindowForm();

    clickDay(dictionary.editor.availability.weekdays["0"]);
    fireEvent.change(screen.getByLabelText(formDictionary.startTime.label), {
      target: { value: "09:00" },
    });
    fireEvent.change(screen.getByLabelText(formDictionary.endTime.label), {
      target: { value: "09:00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(formDictionary.messages.windowZeroLength)
      ).toBeInTheDocument();
    });

    expect(createAvailabilityWindow).not.toHaveBeenCalled();
  });

  it("maps a 400 to the invalid-window message", async () => {
    renderWindowForm();

    vi.mocked(createAvailabilityWindow).mockRejectedValue(
      Object.assign(new Error("400"), {
        isAxiosError: true,
        response: { status: 400 },
      })
    );

    clickDay(dictionary.editor.availability.weekdays["0"]);
    fireEvent.change(screen.getByLabelText(formDictionary.startTime.label), {
      target: { value: "09:00" },
    });
    fireEvent.change(screen.getByLabelText(formDictionary.endTime.label), {
      target: { value: "23:00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(screen.getByText(toasts.errors.invalidWindow)).toBeInTheDocument();
    });
  });

  it("maps a 403 to the forbidden message", async () => {
    renderWindowForm();

    vi.mocked(createAvailabilityWindow).mockRejectedValue(
      Object.assign(new Error("403"), {
        isAxiosError: true,
        response: { status: 403 },
      })
    );

    clickDay(dictionary.editor.availability.weekdays["0"]);
    fireEvent.change(screen.getByLabelText(formDictionary.startTime.label), {
      target: { value: "09:00" },
    });
    fireEvent.change(screen.getByLabelText(formDictionary.endTime.label), {
      target: { value: "23:00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(screen.getByText(toasts.errors.forbidden)).toBeInTheDocument();
    });
  });
});
