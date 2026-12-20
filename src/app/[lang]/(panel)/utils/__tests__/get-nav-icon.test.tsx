import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { getNavIcon } from "../get-nav-icon";

describe("getNavIcon", () => {
  test("returns the icon matching the nav url", () => {
    const { container } = render(getNavIcon("dining-view", { className: "size-4" }));

    expect(container.querySelector("svg")).not.toBeNull();
  });

  test("returns the menu icon for the menu parent url", () => {
    const { container } = render(getNavIcon("menu", { className: "size-4" }));

    expect(container.querySelector("svg")).not.toBeNull();
  });

  test("passes svg props through to the icon", () => {
    const { container } = render(getNavIcon("tables-rack", { className: "size-6" }));

    const svg = container.querySelector("svg");

    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("class")).toContain("size-6");
  });

  test("returns null for an unknown nav url", () => {
    const { container } = render(getNavIcon("unknown-url", {}));

    expect(container.firstElementChild).toBeNull();
  });
});
