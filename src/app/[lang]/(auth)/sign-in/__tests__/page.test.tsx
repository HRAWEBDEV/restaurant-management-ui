import "@testing-library/jest-dom/vitest";
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import fa from "@/internalization/dictionaries/auth/fa.json";

vi.mock("@/internalization/dictionaries/auth/dictionary", async () => {
  const faJson = (
    await import("@/internalization/dictionaries/auth/fa.json")
  ).default;
  return { getDictionary: () => ({ signIn: faJson.signIn }) };
});

import SignInPage from "../page";

test("renders sign-in page with dictionary strings", async () => {
  const page = await SignInPage({
    params: Promise.resolve({ lang: "fa" }),
    searchParams: Promise.resolve({}),
  });

  render(page);

  expect(screen.getByRole("heading", { name: fa.signIn.title })).toBeDefined();
  expect(screen.getByRole("button", { name: fa.signIn.submit })).toBeDefined();
});
