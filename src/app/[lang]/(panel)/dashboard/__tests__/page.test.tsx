import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import fa from "@/internalization/dictionaries/panel/fa.json";
import { DirectionProvider } from "@/components/ui/direction";

vi.mock("@/internalization/dictionaries/panel/dictionary", async () => {
  const faJson = (
    await import("@/internalization/dictionaries/panel/fa.json")
  ).default;
  return { getDictionary: () => faJson };
});

vi.mock("next/navigation", () => ({ notFound: () => {} }));

import DashboardPage from "../page";
import PanelLayout from "../../layout";

test("renders dashboard page placeholder content", async () => {
  const page = await DashboardPage({
    params: Promise.resolve({ lang: "fa" }),
    searchParams: Promise.resolve({}),
  });

  expect(page).toBeDefined();
});

test("renders panel layout with localized sidebar", async () => {
  const layout = await PanelLayout({
    params: Promise.resolve({ lang: "fa" }),
    children: <div>panel content</div>,
  });

  render(
    <DirectionProvider direction="rtl">
      {layout}
    </DirectionProvider>
  );

  expect(
    screen.getAllByText(fa.sidebar.workspace.placeholder.name).length
  ).toBeGreaterThan(0);
  expect(
    screen.getAllByText(fa.sidebar.nav.items[0].title).length
  ).toBeGreaterThan(0);
  expect(screen.getByText(fa.sidebar.user.placeholder.email)).toBeDefined();
  expect(screen.getByText("panel content")).toBeDefined();
});
