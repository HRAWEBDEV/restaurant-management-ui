import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { DirectionProvider } from "@/components/ui/direction";
import {
  ActiveWorkspaceContext,
} from "@/app/[lang]/(panel)/services/active-workspace-context";
import {
  PermissionsContext,
} from "@/app/[lang]/(panel)/services/permissions-context";
import type { PanelWorkspace } from "@/app/[lang]/(panel)/workspaces/services/workspace-service";
import { createPermissionsContextValue } from "@/test/permissions";

import menuFa from "@/internalization/dictionaries/menu/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";

vi.mock("../../services/catalog-item-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../services/catalog-item-service")
    >();

  return {
    ...actual,
    getMenuItemById: vi.fn(),
    getItemVariants: vi.fn(),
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

import { getMenuItemById, getItemVariants } from "../../services/catalog-item-service";
import type {
  GetMenuItemResponse,
  GetItemVariantsResponse,
} from "../../services/catalog-item-service";
import type { MenuItem } from "../../schemas/catalog-item-schema";
import { ItemEditorDialog } from "../ItemEditorDialog";
import type { ItemEditorTab } from "../ItemEditor";

const dictionary = menuFa.items;
const editor = dictionary.editor;

const ITEM_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const testItem: MenuItem = {
  id: ITEM_ID,
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  categoryId: null,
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

const testWorkspace: PanelWorkspace = {
  id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  organizationId: "1b671a64-40d5-491e-99b0-da01ff1f3341",
  name: "شعبه مرکزی",
  slug: "main",
  description: null,
  currency: "IRR",
  timezone: "Asia/Tehran",
  businessDayBoundary: "04:00",
  createdBy: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  minorUnits: 2,
};

function renderEditorDialog({
  item = testItem,
  pending = false,
  tab = "variants",
}: {
  item?: MenuItem | null;
  pending?: boolean;
  tab?: ItemEditorTab;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  if (pending) {
    vi.mocked(getMenuItemById).mockReturnValue(new Promise(() => {}));
  } else {
    vi.mocked(getMenuItemById).mockResolvedValue({
      item,
    } as GetMenuItemResponse);

    const emptyVariants: GetItemVariantsResponse = { variants: [] };

    vi.mocked(getItemVariants).mockResolvedValue(emptyVariants);
  }

  const view = render(
    <QueryClientProvider client={queryClient}>
      <DictionaryProvider
        activity={activityFa}
        meta={metaFa}
        shared={sharedFa}
        settings={settingsFa}
        shortcuts={shortcutsFa}
      >
        <LocaleProvider locale="fa">
          <DirectionProvider direction="rtl">
            <ActiveWorkspaceContext.Provider
              value={{
                activeOrganization: null,
                activeWorkspace: testWorkspace,
                switchToWorkspace: vi.fn(),
              }}
            >
              <PermissionsContext.Provider
                value={createPermissionsContextValue({ workspaceRole: "admin" })}
              >
                <ItemEditorDialog
                  open
                  onOpenChange={vi.fn()}
                  itemId={ITEM_ID}
                  tab={tab}
                  dictionary={dictionary}
                />
              </PermissionsContext.Provider>
            </ActiveWorkspaceContext.Provider>
          </DirectionProvider>
        </LocaleProvider>
      </DictionaryProvider>
    </QueryClientProvider>
  );

  return view;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ItemEditorDialog", () => {
  it("shows the loading bar while the item query is pending", () => {
    renderEditorDialog({ pending: true });

    expect(screen.getByRole("progressbar", { name: editor.loading })).toBeInTheDocument();
  });

  it("shows the not-found state when the item is null", async () => {
    renderEditorDialog({ item: null });

    // The dialog title and the editor body both surface the message.
    const messages = await screen.findAllByText(editor.notFound);

    expect(messages.length).toBeGreaterThanOrEqual(1);
  });

  it("titles the dialog with the item name and renders every tab", async () => {
    renderEditorDialog();

    await screen.findByText(testItem.name);

    expect(screen.getByRole("tab", { name: editor.tabs.variants })).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: editor.tabs.modifierGroups })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: editor.tabs.availability })
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: editor.tabs.soldOut })).toBeInTheDocument();
  });

  it("mounts the variants panel on the default tab", async () => {
    renderEditorDialog();

    await screen.findByText(testItem.name);

    expect(
      screen.getByRole("tab", { name: editor.tabs.variants })
    ).toHaveAttribute("data-active");
    await waitFor(() => {
      expect(
        screen.getByText(dictionary.editor.variants.empty)
      ).toBeInTheDocument();
    });
    expect(getMenuItemById).toHaveBeenCalledWith(ITEM_ID);
  });

  it("opens on the requested tab and mounts its panel", async () => {
    renderEditorDialog({ tab: "soldOut" });

    await screen.findByText(testItem.name);

    expect(
      screen.getByRole("tab", { name: editor.tabs.soldOut })
    ).toHaveAttribute("data-active");
    await waitFor(() => {
      expect(
        screen.getByText(dictionary.list.status.active)
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: editor.soldOut.mark })
    ).toBeInTheDocument();
  });
});
