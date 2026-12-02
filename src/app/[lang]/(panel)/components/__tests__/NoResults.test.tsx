import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { NoResults } from "../NoResults";

afterEach(cleanup);

test("renders the not-found label with the icon", () => {
  const { container, getByText } = render(<NoResults label="موردی یافت نشد" />);

  expect(getByText("موردی یافت نشد")).toBeInTheDocument();
  expect(container.querySelector("svg")).not.toBeNull();
});

test("does not render the search text when it is not provided", () => {
  const { getByText } = render(<NoResults label="No items found" />);

  expect(getByText("No items found")).toBeInTheDocument();
});

test("renders the search text when provided", () => {
  const { getByText } = render(
    <NoResults label="No items found" searchText="burger" />,
  );

  expect(getByText("burger")).toBeInTheDocument();
});
