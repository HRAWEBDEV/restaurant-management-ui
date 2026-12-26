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

import floorFa from "@/internalization/dictionaries/floor/fa.json";

vi.mock("../../services/floor-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/floor-service")
    >();

  return {
    ...actual,
    getSections: vi.fn(),
    deleteSection: vi.fn(),
  };
});

import {
  deleteSection,
  getSections,
} from "../../services/floor-service";
import type {
  GetSectionsResponse,
  GetSectionsErrorStatus,
} from "../../services/floor-service";
import { SectionsList } from "../SectionsList";

const dictionary = floorFa.sections;
const list = dictionary.list;

const workspaceId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

const testSectionA = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  workspaceId,
  name: "سالن اصلی",
  position: 0,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const testSectionB = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  workspaceId,
  name: "تراس",
  position: 1,
  isActive: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const response: GetSectionsResponse = {
  sections: [testSectionA, testSectionB],
};

vi.mocked(deleteSection).mockResolvedValue({
  section: { ...testSectionA, isActive: false },
});

type RenderListProps = {
  /** The effective workspace role; `member` holds no floor grants. */
  workspaceRole?: "admin" | "member";
  /** The sections the engine answers with. */
  data?: GetSectionsResponse;
  /** Reject the sections query with an axios error of this status. */
  errorStatus?: GetSectionsErrorStatus | 500;
};

function renderList({
  workspaceRole = "admin",
  data = response,
  errorStatus,
}: RenderListProps = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  if (errorStatus) {
    vi.mocked(getSections).mockRejectedValue(
      Object.assign(new Error(String(errorStatus)), {
        isAxiosError: true,
        response: { status: errorStatus },
      })
    );
  } else {
    vi.mocked(getSections).mockResolvedValue(data);
  }

  const permissionStubs = createPermissionsContextValue({ workspaceRole });

  render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider locale="fa">
        <DirectionProvider direction="rtl">
          <PermissionsContext.Provider value={permissionStubs}>
            <SectionsList dictionary={dictionary} />
            <Toaster />
          </PermissionsContext.Provider>
        </DirectionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  return { queryClient };
}

function findRowByName(name: string) {
  return screen.findByText(name).then(() =>
    screen.getByText(name).closest("tr")!
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SectionsList", () => {
  it("renders every section with its status badge", async () => {
    renderList();

    const activeRow = await findRowByName(testSectionA.name);
    expect(
      within(activeRow).getByText(list.status.active)
    ).toBeInTheDocument();

    const archivedRow = screen.getByText(testSectionB.name).closest("tr")!;
    expect(
      within(archivedRow).getByText(list.status.archived)
    ).toBeInTheDocument();
  });

  it("orders the sections by their position", async () => {
    renderList();

    await screen.findByText(testSectionB.name);

    const rows = screen.getAllByRole("row");

    expect(rows[1]?.textContent).toContain(testSectionA.name);
    expect(rows[2]?.textContent).toContain(testSectionB.name);
  });

  it("filters the sections through the search field", async () => {
    renderList();

    await findRowByName(testSectionA.name);

    fireEvent.change(screen.getByLabelText(list.search.label), {
      target: { value: "تراس" },
    });

    await waitFor(() => {
      expect(screen.queryByText(testSectionA.name)).toBeNull();
      expect(screen.getByText(testSectionB.name)).toBeInTheDocument();
    });
  });

  it("archives a section through the row menu and the confirm dialog", async () => {
    renderList();

    const activeRow = await findRowByName(testSectionA.name);

    fireEvent.click(
      within(activeRow).getByRole("button", { name: list.rowMenu.label })
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: list.rowMenu.archive })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: dictionary.archiveDialog.confirm,
      })
    );

    await waitFor(() => {
      expect(deleteSection).toHaveBeenCalledWith(testSectionA.id);
    });
    expect(deleteSection).toHaveBeenCalledTimes(1);
  });

  it("shows the error message on a 403 response", async () => {
    renderList({ errorStatus: 403 });

    await waitFor(() => {
      expect(
        screen.getByText(dictionary.toasts.errors.forbidden)
      ).toBeInTheDocument();
    });
  });

  it("hides the create button and row menus for members without floor grants", async () => {
    renderList({ workspaceRole: "member" });

    await findRowByName(testSectionA.name);

    expect(
      screen.queryByRole("button", { name: dictionary.create })
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: list.rowMenu.label })
    ).toBeNull();
  });
});
