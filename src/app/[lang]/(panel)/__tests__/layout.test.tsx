import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DirectionProvider } from "@/components/ui/direction";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import type { PanelUser } from "../user/services/user-service";

vi.mock("@/internalization/dictionaries/shared/dictionary", async () => {
  const faJson = (await import("@/internalization/dictionaries/shared/fa.json"))
    .default;
  return { getDictionary: () => faJson };
});

vi.mock("next/navigation", () => ({
  notFound: () => {},
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/fa/restaurant/main-branch",
  useSearchParams: () => new URLSearchParams(""),
}));

vi.mock("../user/services/user-service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../user/services/user-service")>();

  return {
    ...actual,
    USER_INFO_PATH: "/v1/users/info",
    getUserInfo: vi.fn().mockResolvedValue({ user: null as PanelUser | null }),
    getUserInfoErrorStatus: () => null,
  };
});

vi.mock(
  "../organizations/services/organization-service",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../organizations/services/organization-service")
      >();

    return {
      ...actual,
      getOrganizations: vi.fn().mockResolvedValue({
        organizations: [
          {
            id: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
            name: "Restaurant",
            slug: "restaurant",
            logo: null,
            description: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
      getOrganizationsErrorStatus: () => null,
    };
  },
);

vi.mock("../workspaces/services/workspace-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../workspaces/services/workspace-service")
    >();

  return {
    ...actual,
    getWorkspaces: vi.fn().mockResolvedValue({
      workspaces: [
        {
          workspace: {
            id: "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01",
            organizationId: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
            name: "Main Branch",
            slug: "main-branch",
            description: null,
            createdBy: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
          organization: {
            id: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
            name: "Restaurant",
            slug: "restaurant",
            logo: null,
            description: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
          member: {
            id: "c2a5e8f0-1d3b-4a6c-8e9f-2b4d6a8c0e02",
            organizationId: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01",
            userId: "user-1",
            role: "owner",
            joinedAt: "2026-01-01T00:00:00.000Z",
            addedBy: null,
          },
        },
      ],
    }),
    getWorkspacesErrorStatus: () => null,
  };
});

import PanelLayout from "../layout";

test("renders panel layout with localized sidebar", async () => {
  const layout = await PanelLayout({
    params: Promise.resolve({ lang: "fa" }),
    children: <div>panel content</div>,
  });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <LocaleProvider locale="fa">
      <QueryClientProvider client={queryClient}>
        <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
          <DirectionProvider direction="rtl">{layout}</DirectionProvider>
        </DictionaryProvider>
      </QueryClientProvider>
    </LocaleProvider>,
  );

  await waitFor(() => expect(screen.getByText("panel content")).toBeDefined());

  await waitFor(() =>
    expect(screen.getAllByText("Main Branch").length).toBeGreaterThan(0),
  );
});
