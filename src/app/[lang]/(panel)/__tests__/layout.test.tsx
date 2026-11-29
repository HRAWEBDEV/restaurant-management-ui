import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fa from "@/internalization/dictionaries/panel/fa.json";
import { DirectionProvider } from "@/components/ui/direction";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import type { PanelUser } from "../user/services/user-service";

vi.mock("@/internalization/dictionaries/panel/dictionary", async () => {
  const faJson = (
    await import("@/internalization/dictionaries/panel/fa.json")
  ).default;
  return { getDictionary: () => faJson };
});

vi.mock("next/navigation", () => ({
  notFound: () => {},
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("../user/services/user-service", () => ({
  USER_INFO_PATH: "/v1/users/info",
  getUserInfo: vi.fn().mockResolvedValue({ user: null as PanelUser | null }),
  getUserInfoErrorStatus: () => null,
}));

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
        <DirectionProvider direction="rtl">{layout}</DirectionProvider>
      </QueryClientProvider>
    </LocaleProvider>,
  );

  await waitFor(() =>
    expect(screen.getByText("panel content")).toBeDefined(),
  );

  expect(
    screen.getAllByText(fa.sidebar.workspace.placeholder.name).length
  ).toBeGreaterThan(0);
  expect(
    screen.getAllByText(fa.sidebar.nav.items[0].title).length
  ).toBeGreaterThan(0);
  expect(screen.getByText(fa.sidebar.user.placeholder.email)).toBeDefined();
});
