import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { DirectionProvider } from "@/components/ui/direction";
import { Toaster } from "@/components/ui/sonner";

import reservationsFa from "@/internalization/dictionaries/reservations/fa.json";

vi.mock("../../services/reservation-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/reservation-service")
    >();

  return {
    ...actual,
    createReservation: vi.fn(),
    updateReservation: vi.fn(),
  };
});

import {
  createReservation,
  updateReservation,
} from "../../services/reservation-service";
import type { Reservation } from "../../schemas/reservation-schema";
import type { FloorTable } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import { ReservationForm } from "../ReservationForm";

const dictionary = reservationsFa;
const formDictionary = dictionary.form;
const toasts = dictionary.toasts;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testTables: FloorTable[] = [
  {
    id: "0d5c1f88-7b6b-4f0e-9d3a-2c6f8a1b9e01",
    workspaceId,
    sectionId: null,
    name: "میز ۱۰۱",
    seatCount: 4,
    state: "free",
    posX: null,
    posY: null,
    mergedIntoId: null,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "0d5c1f88-7b6b-4f0e-9d3a-2c6f8a1b9e02",
    workspaceId,
    sectionId: null,
    name: "میز ۱۰۲",
    seatCount: 6,
    state: "free",
    posX: null,
    posY: null,
    mergedIntoId: null,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const testReservation: Reservation = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  guestName: "علی رضایی",
  guestPhone: "09120000000",
  partySize: 2,
  scheduledFor: "2026-01-02T16:00:00.000Z",
  status: "pending",
  tableId: testTables[0].id,
  notes: "کنار پنجره",
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

type RenderFormProps = {
  reservation?: Reservation | null;
  tables?: FloorTable[];
  /** Reject the mutation with an axios error of this status. */
  errorStatus?: 400 | 403 | 404 | 409;
};

function renderReservationForm({
  reservation = null,
  tables = testTables,
  errorStatus,
}: RenderFormProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const onSuccess = vi.fn();

  if (errorStatus) {
    vi.mocked(createReservation).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
    vi.mocked(updateReservation).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(createReservation).mockResolvedValue({
      reservation: testReservation,
    });
    vi.mocked(updateReservation).mockResolvedValue({
      reservation: testReservation,
    });
  }

  render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <ReservationForm
            reservation={reservation}
            tables={tables}
            dictionary={dictionary}
            onSuccess={onSuccess}
          />
          <Toaster />
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  return { onSuccess };
}

function fillRequiredFields({ partySize = "2" }: { partySize?: string } = {}) {
  // The date picker is a pop-over calendar (covered by the Calendar's own
  // tests); the form-level tests only assert the trigger exists here.
  fireEvent.change(screen.getByLabelText(formDictionary.guestName.label), {
    target: { value: "سارا محمدی" },
  });
  fireEvent.change(screen.getByLabelText(formDictionary.partySize.label), {
    target: { value: partySize },
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReservationForm", () => {
  it("renders every field in create mode", () => {
    renderReservationForm();

    expect(
      screen.getByLabelText(formDictionary.guestName.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.guestPhone.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.partySize.label)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: formDictionary.scheduledDate.label })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.scheduledTime.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.table.label)
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(formDictionary.notes.label)
    ).toBeInTheDocument();
  });

  it("rejects a submit without a date or time with the localized messages", async () => {
    const { onSuccess } = renderReservationForm();

    // The confirm button stays disabled while the form is pristine.
    const submitButton = screen.getByRole("button", {
      name: formDictionary.submitLabel.create,
    });
    expect(submitButton).toBeDisabled();

    fillRequiredFields();
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(
        screen.getByText(formDictionary.messages.dateRequired)
      ).toBeInTheDocument();
      expect(
        screen.getByText(formDictionary.messages.timeRequired)
      ).toBeInTheDocument();
    });

    expect(createReservation).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("rejects a zero party size with the localized message", async () => {
    renderReservationForm();

    fillRequiredFields({ partySize: "0" });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.create })
    );

    await waitFor(() => {
      expect(
        screen.getByText(formDictionary.messages.partySizeInvalid)
      ).toBeInTheDocument();
    });

    expect(createReservation).not.toHaveBeenCalled();
  });

  it("edits the reservation in edit mode with the schedule round-tripped to ISO", async () => {
    renderReservationForm({ reservation: testReservation });

    fireEvent.change(screen.getByLabelText(formDictionary.guestName.label), {
      target: { value: "علی رضایی مقدم" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.edit })
    );

    await waitFor(() => {
      expect(updateReservation).toHaveBeenCalledWith(testReservation.id, {
        guestName: "علی رضایی مقدم",
        guestPhone: testReservation.guestPhone,
        partySize: testReservation.partySize,
        // The schedule round-trips through the local wall clock; with zero
        // seconds the ISO instant is reproduced exactly.
        scheduledFor: testReservation.scheduledFor,
        tableId: testReservation.tableId,
        notes: testReservation.notes,
      });
    });
    expect(createReservation).not.toHaveBeenCalled();
  });

  it("shows the conflict toast when a terminal reservation rejects the update", async () => {
    renderReservationForm({
      reservation: { ...testReservation, status: "seated" },
      errorStatus: 409,
    });

    fireEvent.change(screen.getByLabelText(formDictionary.guestName.label), {
      target: { value: "علی رضایی مقدم" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.edit })
    );

    await waitFor(() => {
      expect(screen.getByText(toasts.errors.conflict)).toBeInTheDocument();
    });
  });

  it("maps a 403 to the forbidden toast in edit mode", async () => {
    renderReservationForm({ reservation: testReservation, errorStatus: 403 });

    fireEvent.change(screen.getByLabelText(formDictionary.guestName.label), {
      target: { value: "علی رضایی مقدم" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: formDictionary.submitLabel.edit })
    );

    await waitFor(() => {
      expect(screen.getByText(toasts.errors.forbidden)).toBeInTheDocument();
    });
  });
});
