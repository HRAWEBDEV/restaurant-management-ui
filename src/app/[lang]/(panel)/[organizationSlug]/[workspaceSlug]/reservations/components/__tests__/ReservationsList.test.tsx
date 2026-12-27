import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { DirectionProvider } from "@/components/ui/direction";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";
import { Toaster } from "@/components/ui/sonner";

import reservationsFa from "@/internalization/dictionaries/reservations/fa.json";

vi.mock("../../services/reservation-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/reservation-service")
    >();

  return {
    ...actual,
    getReservations: vi.fn(),
    updateReservation: vi.fn(),
    deleteReservation: vi.fn(),
    seatReservation: vi.fn(),
  };
});

vi.mock(
  "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/services/floor-service",
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import("@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/services/floor-service")
    >();

    return {
      ...actual,
      getTables: vi.fn(),
    };
  }
);

import {
  getReservations,
  updateReservation,
  deleteReservation,
  seatReservation,
} from "../../services/reservation-service";
import type { GetReservationsResponse } from "../../services/reservation-service";
import { getTables } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/services/floor-service";
import type { FloorTable as FloorTableRow } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-table-schema";
import type { Reservation } from "../../schemas/reservation-schema";
import { ReservationsList } from "../ReservationsList";

const dictionary = reservationsFa;
const list = dictionary.list;
const toasts = dictionary.toasts;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const freeTable: FloorTableRow = {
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
};

const seatedTable: FloorTableRow = {
  id: "0d5c1f88-7b6b-4f0e-9d3a-2c6f8a1b9e02",
  workspaceId,
  sectionId: null,
  name: "میز ۱۰۲",
  seatCount: 2,
  state: "seated",
  posX: null,
  posY: null,
  mergedIntoId: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const pendingReservation: Reservation = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  guestName: "علی رضایی",
  guestPhone: "09120000000",
  partySize: 2,
  scheduledFor: "2026-01-02T16:00:00.000Z",
  status: "pending",
  tableId: freeTable.id,
  notes: null,
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const confirmedReservation: Reservation = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  guestName: "سارا محمدی",
  guestPhone: null,
  partySize: 5,
  scheduledFor: "2026-01-03T17:30:00.000Z",
  status: "confirmed",
  tableId: null,
  notes: null,
  createdBy: null,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const response: GetReservationsResponse = {
  reservations: [pendingReservation, confirmedReservation],
};

vi.mocked(updateReservation).mockResolvedValue({
  reservation: pendingReservation,
});
vi.mocked(deleteReservation).mockResolvedValue({
  reservation: pendingReservation,
});
vi.mocked(seatReservation).mockResolvedValue({
  reservation: { ...confirmedReservation, status: "seated" },
});

type RenderListProps = {
  /** The effective workspace role; `member` holds no floor grants. */
  workspaceRole?: "admin" | "member";
  /** The reservations the engine answers with. */
  data?: GetReservationsResponse;
  /** Keep the query pending forever (skeleton/LinearLoading state). */
  pending?: boolean;
  /** Reject the reservations query with an axios error of this status. */
  errorStatus?: 401 | 403 | 500;
};

function renderList({
  workspaceRole = "admin",
  data = response,
  pending = false,
  errorStatus,
}: RenderListProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  if (pending) {
    vi.mocked(getReservations).mockReturnValue(new Promise(() => {}));
  } else if (errorStatus) {
    vi.mocked(getReservations).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getReservations).mockResolvedValue(data);
  }

  vi.mocked(getTables).mockResolvedValue({
    tables: [freeTable, seatedTable],
  });

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <ReservationsList dictionary={dictionary} />
            <Toaster />
          </PermissionsContext.Provider>
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  return { view, queryClient };
}

async function findRowByName(name: string) {
  await screen.findByText(name);

  return screen.getByText(name).closest("tr");
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReservationsList", () => {
  it("renders every reservation with its status badge and table name", async () => {
    renderList();

    const pendingRow = await findRowByName(pendingReservation.guestName);
    expect(pendingRow).not.toBeNull();
    expect(within(pendingRow!).getByText(list.status.pending)).toBeInTheDocument();
    expect(within(pendingRow!).getByText(freeTable.name)).toBeInTheDocument();

    const confirmedRow = screen
      .getByText(confirmedReservation.guestName)
      .closest("tr");
    expect(
      within(confirmedRow!).getByText(list.status.confirmed)
    ).toBeInTheDocument();
    expect(within(confirmedRow!).getByText(list.noTable)).toBeInTheDocument();
  });

  it("renders the reservations in the engine's earliest-first order", async () => {
    renderList({
      data: { reservations: [confirmedReservation, pendingReservation] },
    });

    await screen.findByText(pendingReservation.guestName);

    const names = screen
      .getAllByText(/علی رضایی|سارا محمدی/)
      .map((element) => element.textContent);

    expect(names).toEqual([
      confirmedReservation.guestName,
      pendingReservation.guestName,
    ]);
  });

  it("hides the create button without the reservation create grant", () => {
    renderList({ workspaceRole: "member" });

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).toBeNull();
  });

  it("keeps the filters disabled and shows the loading bar while pending", () => {
    renderList({ pending: true });

    expect(screen.getByLabelText(list.search.label)).toBeDisabled();
    expect(
      screen.getByRole("progressbar", { name: dictionary.loading })
    ).toBeInTheDocument();
  });

  it("shows the forbidden message when the query is rejected with 403", async () => {
    renderList({ errorStatus: 403 });

    await screen.findByText(toasts.errors.forbidden);
  });

  it("shows the empty message when the workspace has no reservations", async () => {
    renderList({ data: { reservations: [] } });

    await screen.findByText(list.empty);
  });

  it("shows the filtered empty message when no reservation matches the search", async () => {
    renderList();

    await findRowByName(pendingReservation.guestName);

    const search = screen.getByLabelText(list.search.label) as HTMLInputElement;
    fireEvent.change(search, { target: { value: "دسری" } });

    await screen.findByText(list.emptyFiltered);
  });

  it("narrows the visible rows to the search match", async () => {
    renderList();

    await findRowByName(pendingReservation.guestName);

    // Only the confirmed row survives the confirmed filter.
    const search = screen.getByLabelText(list.search.label);
    expect(search).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "سارا" } });

    await waitFor(() => {
      expect(
        screen.queryByText(pendingReservation.guestName)
      ).toBeNull();
      expect(
        screen.getByText(confirmedReservation.guestName)
      ).toBeInTheDocument();
    });
  });

  it("confirms a pending reservation through its row menu", async () => {
    renderList();

    const pendingRow = await findRowByName(pendingReservation.guestName);
    fireEvent.click(
      within(pendingRow!).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(
      await screen.findByRole("menuitem", { name: list.rowMenu.confirm })
    );

    await waitFor(() => {
      expect(updateReservation).toHaveBeenCalledWith(pendingReservation.id, {
        status: "confirmed",
      });
      expect(screen.getByText(toasts.confirmed)).toBeInTheDocument();
    });
  });

  it("offers no lifecycle actions on a terminal reservation but keeps delete", async () => {
    renderList({
      data: {
        reservations: [
          { ...pendingReservation, status: "cancelled", tableId: null },
        ],
      },
    });

    const cancelledRow = await findRowByName(pendingReservation.guestName);
    fireEvent.click(
      within(cancelledRow!).getByRole("button", { name: list.rowMenu.label })
    );

    const menu = await screen.findByRole("menu");

    expect(
      within(menu).queryByRole("menuitem", { name: list.rowMenu.edit })
    ).toBeNull();
    expect(
      within(menu).queryByRole("menuitem", { name: list.rowMenu.cancel })
    ).toBeNull();
    expect(
      within(menu).getByRole("menuitem", { name: list.rowMenu.delete })
    ).toBeInTheDocument();
  });

  it("deletes a reservation after confirmation", async () => {
    renderList();

    const pendingRow = await findRowByName(pendingReservation.guestName);
    fireEvent.click(
      within(pendingRow!).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(
      await screen.findByRole("menuitem", { name: list.rowMenu.delete })
    );

    fireEvent.click(
      await screen.findByRole("button", { name: dictionary.deleteDialog.confirm })
    );

    await waitFor(() => {
      expect(deleteReservation).toHaveBeenCalledWith(pendingReservation.id);
      expect(screen.getByText(toasts.deleted)).toBeInTheDocument();
    });
  });

  it("opens the seat dialog for a confirmed reservation and validates the table choice", async () => {
    renderList();

    const confirmedRow = await findRowByName(confirmedReservation.guestName);
    fireEvent.click(
      within(confirmedRow!).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(
      await screen.findByRole("menuitem", { name: list.rowMenu.seat })
    );

    expect(
      await screen.findByText(
        dictionary.seatDialog.title.replace("{name}", confirmedReservation.guestName)
      )
    ).toBeInTheDocument();

    // No table picked yet: the submit is blocked by the localized message.
    fireEvent.click(
      screen.getByRole("button", { name: dictionary.seatDialog.submit })
    );

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.seatDialog.messages.tableRequired)
      ).toBeInTheDocument();
    });

    expect(seatReservation).not.toHaveBeenCalled();
  });

  it("shows the pending spinner toast state on a failed transition with 409", async () => {
    renderList();

    vi.mocked(updateReservation).mockRejectedValue(
      Object.assign(new Error("409"), {
        isAxiosError: true,
        response: { status: 409 },
      })
    );

    const pendingRow = await findRowByName(pendingReservation.guestName);
    fireEvent.click(
      within(pendingRow!).getByRole("button", { name: list.rowMenu.label })
    );

    fireEvent.click(
      await screen.findByRole("menuitem", { name: list.rowMenu.confirm })
    );

    await screen.findByText(toasts.errors.conflict);
  });
});
