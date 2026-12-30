import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const { pathname, back } = vi.hoisted(() => ({
  pathname: { current: "/fa/restaurant/main-branch/menu" },
  back: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ back }),
}));

import { HistoryProvider } from "../../services/HistoryProvider";
import { HeaderBackButton } from "../HeaderBackButton";

function buildTree() {
  return (
    <HistoryProvider>
      <HeaderBackButton label="بازگشت" />
    </HistoryProvider>
  );
}

function renderBackButton() {
  return render(buildTree());
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  pathname.current = "/fa/restaurant/main-branch/menu";
});

describe("HeaderBackButton", () => {
  test("renders with the localized label", () => {
    renderBackButton();

    expect(screen.getByRole("button", { name: "بازگشت" })).toBeInTheDocument();
  });

  test("is disabled when there is no history to go back to", () => {
    renderBackButton();

    expect(screen.getByRole("button", { name: "بازگشت" })).toBeDisabled();
  });

  test("navigates back when clicked with history available", () => {
    const { rerender } = renderBackButton();

    pathname.current = "/fa/restaurant/main-branch/orders";
    rerender(buildTree());

    const button = screen.getByRole("button", { name: "بازگشت" });
    expect(button).toBeEnabled();

    fireEvent.click(button);

    expect(back).toHaveBeenCalledTimes(1);
  });

  test("stays disabled after popping back to the only tracked entry", () => {
    const { rerender } = renderBackButton();

    pathname.current = "/fa/restaurant/main-branch/orders";
    rerender(buildTree());

    expect(screen.getByRole("button", { name: "بازگشت" })).toBeEnabled();

    pathname.current = "/fa/restaurant/main-branch/menu";
    rerender(buildTree());

    expect(screen.getByRole("button", { name: "بازگشت" })).toBeDisabled();
    expect(back).not.toHaveBeenCalled();
  });

  test("hides the button below the lg breakpoint", () => {
    const { container } = renderBackButton();

    const wrapper = container.firstElementChild;

    expect(wrapper).toHaveClass("hidden", "lg:flex");
  });
});
