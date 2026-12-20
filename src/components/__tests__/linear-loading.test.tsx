import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LinearLoading } from "../linear-loading";

describe("LinearLoading", () => {
  afterEach(cleanup);

  it("renders an indeterminate progress bar with two indicator bars", () => {
    const { container } = render(<LinearLoading label="Loading members…" />);

    const bar = container.querySelector('[data-slot="linear-loading"]');

    expect(bar).not.toBeNull();
    expect(bar).toHaveAttribute("role", "progressbar");
    expect(bar).toHaveAttribute("aria-label", "Loading members…");
    expect(
      container.querySelectorAll('[data-slot="linear-loading"] > div'),
    ).toHaveLength(2);
  });

  it("merges className and spreads extra props onto the root", () => {
    const { container } = render(
      <LinearLoading
        label="Loading members…"
        className="mt-2"
        data-testid="linear-loading"
      />,
    );

    const bar = container.querySelector('[data-slot="linear-loading"]');

    expect(bar).toHaveClass("mt-2");
    expect(bar).toHaveAttribute("data-testid", "linear-loading");
  });
});
