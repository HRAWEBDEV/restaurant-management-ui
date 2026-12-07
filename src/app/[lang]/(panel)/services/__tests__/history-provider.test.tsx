import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const { pathname, search, back } = vi.hoisted(() => ({
  pathname: { current: "/fa" },
  search: { current: "" },
  back: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
  useSearchParams: () => new URLSearchParams(search.current),
  useRouter: () => ({ back }),
}));

import { usePanelHistory } from "../history-context";
import { HistoryProvider } from "../HistoryProvider";

function HistoryProbe() {
  const { entries, current, canBack, back: goBack } = usePanelHistory();

  return (
    <div data-testid="history-probe">
      <span data-testid="history-entries">
        {entries.map((entry) => entry.href).join("|")}
      </span>
      <span data-testid="history-current">{current?.href ?? "none"}</span>
      <span data-testid="history-can-back">{String(canBack)}</span>
      <button type="button" data-testid="history-back" onClick={goBack}>
        back
      </button>
    </div>
  );
}

function renderWithProvider() {
  const renderResult = render(
    <HistoryProvider>
      <HistoryProbe />
    </HistoryProvider>,
  );

  function navigate(path: string, query = "") {
    pathname.current = path;
    search.current = query;
    renderResult.rerender(
      <HistoryProvider>
        <HistoryProbe />
      </HistoryProvider>,
    );
  }

  return { navigate, ...renderResult };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  pathname.current = "/fa";
  search.current = "";
});

describe("HistoryProvider", () => {
  test("seeds the tracker with the current location on mount", () => {
    pathname.current = "/fa/restaurant/main-branch/orders";

    renderWithProvider();

    expect(screen.getByTestId("history-current").textContent).toBe(
      "/fa/restaurant/main-branch/orders",
    );
    expect(screen.getByTestId("history-entries").textContent).toBe(
      "/fa/restaurant/main-branch/orders",
    );
    expect(screen.getByTestId("history-can-back").textContent).toBe("false");
  });

  test("seeds the tracker with the query string included", () => {
    pathname.current = "/fa/restaurant/main-branch/orders";
    search.current = "status=open&page=2";

    renderWithProvider();

    expect(screen.getByTestId("history-current").textContent).toBe(
      "/fa/restaurant/main-branch/orders?status=open&page=2",
    );
  });

  test("pushes a new entry when the path changes", () => {
    pathname.current = "/fa/restaurant/main-branch/menu";

    const { navigate } = renderWithProvider();

    expect(screen.getByTestId("history-entries").textContent).toBe(
      "/fa/restaurant/main-branch/menu",
    );
    expect(screen.getByTestId("history-can-back").textContent).toBe("false");

    navigate("/fa/restaurant/main-branch/orders");

    expect(screen.getByTestId("history-entries").textContent).toBe(
      "/fa/restaurant/main-branch/menu|/fa/restaurant/main-branch/orders",
    );
    expect(screen.getByTestId("history-can-back").textContent).toBe("true");
  });

  test("replaces the current entry when only the query string changes", () => {
    pathname.current = "/fa/restaurant/main-branch/orders";
    const { navigate } = renderWithProvider();

    navigate("/fa/restaurant/main-branch/orders", "status=open");

    expect(screen.getByTestId("history-entries").textContent).toBe(
      "/fa/restaurant/main-branch/orders?status=open",
    );
    expect(screen.getByTestId("history-can-back").textContent).toBe("false");
  });

  test("query-only changes on a page with prior history keep the depth unchanged", () => {
    pathname.current = "/fa/restaurant/main-branch/menu";

    const { navigate } = renderWithProvider();

    navigate("/fa/restaurant/main-branch/orders");
    navigate("/fa/restaurant/main-branch/orders", "status=open");
    navigate("/fa/restaurant/main-branch/orders", "status=closed");

    expect(screen.getByTestId("history-entries").textContent).toBe(
      "/fa/restaurant/main-branch/menu|/fa/restaurant/main-branch/orders?status=closed",
    );
    expect(screen.getByTestId("history-can-back").textContent).toBe("true");
  });

  test("ignores re-renders for the same location", () => {
    pathname.current = "/fa/restaurant/main-branch/orders";

    const { navigate, rerender } = renderWithProvider();

    rerender(
      <HistoryProvider>
        <HistoryProbe />
      </HistoryProvider>,
    );
    navigate("/fa/restaurant/main-branch/orders");

    expect(screen.getByTestId("history-entries").textContent).toBe(
      "/fa/restaurant/main-branch/orders",
    );
  });

  test("pops the top entry when navigating back to the previous location", () => {
    pathname.current = "/fa/restaurant/main-branch/menu";

    const { navigate } = renderWithProvider();

    navigate("/fa/restaurant/main-branch/orders");
    navigate("/fa/restaurant/main-branch/menu");
    navigate("/fa/restaurant/main-branch/orders");

    expect(screen.getByTestId("history-entries").textContent).toBe(
      "/fa/restaurant/main-branch/menu|/fa/restaurant/main-branch/orders",
    );

    navigate("/fa/restaurant/main-branch/menu");

    expect(screen.getByTestId("history-entries").textContent).toBe(
      "/fa/restaurant/main-branch/menu",
    );
    expect(screen.getByTestId("history-current").textContent).toBe(
      "/fa/restaurant/main-branch/menu",
    );
    expect(screen.getByTestId("history-can-back").textContent).toBe("false");
  });

  test("caps the tracked entries at the maximum depth", () => {
    pathname.current = "/fa/restaurant/main-branch/page-0";

    const { navigate } = renderWithProvider();

    for (let index = 1; index < 60; index += 1) {
      navigate(`/fa/restaurant/main-branch/page-${index}`);
    }

    const entries = screen
      .getByTestId("history-entries")
      .textContent!.split("|");

    expect(entries).toHaveLength(50);
    expect(entries[0]).toBe("/fa/restaurant/main-branch/page-10");
    expect(entries[entries.length - 1]).toBe(
      "/fa/restaurant/main-branch/page-59",
    );
  });

  test("back navigates through the browser history", () => {
    renderWithProvider();

    fireEvent.click(screen.getByTestId("history-back"));

    expect(back).toHaveBeenCalledTimes(1);
  });

  test("usePanelHistory throws outside of HistoryProvider", () => {
    expect(() => render(<HistoryProbe />)).toThrow("outside of its provider");
  });
});
