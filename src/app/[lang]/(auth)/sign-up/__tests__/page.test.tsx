import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fa from "@/internalization/dictionaries/auth/fa.json";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { AuthBroadcastProvider } from "@/services/AuthBroadcastProvider";

vi.mock("@/internalization/dictionaries/auth/dictionary", async () => {
  const faJson = (
    await import("@/internalization/dictionaries/auth/fa.json")
  ).default;
  return { getDictionary: () => ({ signUp: faJson.signUp }) };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  notFound: () => {
    throw new Error("notFound");
  },
}));

import SignUpPage from "../page";

test("renders sign-up page with dictionary strings", async () => {
  const page = await SignUpPage({
    params: Promise.resolve({ lang: "fa" }),
    searchParams: Promise.resolve({}),
  });

  render(
    <QueryClientProvider client={new QueryClient()}>
      <LocaleProvider locale="fa">
        <AuthBroadcastProvider>{page}</AuthBroadcastProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );

  expect(screen.getByRole("heading", { name: fa.signUp.title })).toBeDefined();
  expect(screen.getByRole("tab", { name: fa.signUp.tabs.account })).toBeDefined();
  expect(
    screen.getByRole("tab", { name: fa.signUp.tabs.organization })
  ).toBeDefined();
  expect(
    screen.getByRole("button", { name: fa.signUp.continue })
  ).toBeDefined();
});
