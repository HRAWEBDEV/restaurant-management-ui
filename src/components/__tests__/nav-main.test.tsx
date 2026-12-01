import "@testing-library/jest-dom/vitest";
import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import fa from "@/internalization/dictionaries/shared/fa.json";

import { NavSearch } from "../nav-main";

const labels = fa.sidebar.search;

test("gives the search input an accessible name and placeholder", () => {
  const { unmount } = render(<NavSearch labels={labels} />);

  const input = screen.getByRole("searchbox", { name: labels.placeholder });

  expect(input).toHaveAttribute("placeholder", labels.placeholder);
  unmount();
});

test("gives the bookmarks button an accessible name", () => {
  const { unmount } = render(<NavSearch labels={labels} />);

  expect(
    screen.getByRole("button", { name: labels.bookmarks })
  ).toBeInTheDocument();
  unmount();
});
