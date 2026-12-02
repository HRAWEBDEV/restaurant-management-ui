import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test } from "vitest";
import { cleanup, render } from "@testing-library/react";
import fa from "@/internalization/dictionaries/shared/fa.json";

import { HeaderTools } from "../HeaderTools";

const labels = fa.header.tools;

afterEach(() => {
  cleanup();
});

test("renders the theme controller with its trigger", () => {
  const { container, unmount } = render(
    <HeaderTools labels={{ theme: labels.theme }} />,
  );

  expect(
    container.querySelector(`[aria-label="${labels.theme.label}"]`),
  ).not.toBeNull();
  unmount();
});
