import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { LoadingOverlay } from "../LoadingOverlay";

afterEach(() => {
  cleanup();
});

describe("LoadingOverlay", () => {
  test("renders a full screen blocking overlay with a spinner", () => {
    const { container, getByRole } = render(<LoadingOverlay />);

    const overlay = container.firstElementChild as HTMLElement;

    expect(overlay).toHaveClass("fixed", "inset-0", "z-50");
    expect(overlay).toHaveAttribute("aria-busy", "true");
    expect(getByRole("status")).toBeInTheDocument();
  });

  test("accepts a custom className", () => {
    const { container } = render(<LoadingOverlay className="opacity-50" />);

    expect(container.firstElementChild).toHaveClass("opacity-50");
  });
});
