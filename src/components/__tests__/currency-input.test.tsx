import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { CurrencyInput } from "../currency-input";

function renderCurrencyInput(
  props: Partial<React.ComponentProps<typeof CurrencyInput>> = {},
) {
  // Wrapped so the spy only records the values argument (the callback also
  // receives a second source-info argument).
  const onValueChange = vi.fn();
  const handleValueChange = (values: Parameters<typeof onValueChange>[0]) => {
    onValueChange(values);
  };

  const { container } = render(
    <CurrencyInput
      currency="IRR"
      minorUnits={2}
      value=""
      onValueChange={handleValueChange}
      aria-label="price"
      {...props}
    />,
  );

  return { container, onValueChange };
}

afterEach(() => {
  cleanup();
});

describe("CurrencyInput", () => {
  it("shows the workspace currency inside the field", () => {
    const { container } = renderCurrencyInput();

    fireEvent.change(screen.getByLabelText("price"), {
      target: { value: "12.5" },
    });

    expect(container.querySelector("input")).toHaveValue("12.5 IRR");
  });

  it("caps the decimals at the currency's minor-unit exponent", () => {
    const { container } = renderCurrencyInput();

    fireEvent.change(screen.getByLabelText("price"), {
      target: { value: "12.345" },
    });

    expect(container.querySelector("input")).toHaveValue("12.34 IRR");
  });

  it("thousand-groups the amount while typing", () => {
    const { container, onValueChange } = renderCurrencyInput();

    fireEvent.change(screen.getByLabelText("price"), {
      target: { value: "12000000" },
    });

    expect(container.querySelector("input")).toHaveValue("12,000,000 IRR");
    expect(onValueChange).toHaveBeenLastCalledWith({
      floatValue: 12000000,
      formattedValue: "12,000,000 IRR",
      value: "12000000",
    });
  });

  it("reports the typed amount as a plain decimal string", () => {
    const { onValueChange } = renderCurrencyInput();

    fireEvent.change(screen.getByLabelText("price"), {
      target: { value: "1250.00" },
    });

    expect(onValueChange).toHaveBeenCalledWith(
      expect.objectContaining({ value: "1250.00" }),
    );
  });

  it("rejects a leading minus sign when negatives are not allowed", () => {
    const { container, onValueChange } = renderCurrencyInput({
      allowNegative: false,
    });

    fireEvent.change(screen.getByLabelText("price"), {
      target: { value: "-5" },
    });

    expect(container.querySelector("input")).toHaveValue("5 IRR");
    expect(onValueChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: "5" }),
    );
  });

  it("accepts a leading minus sign for price deltas", () => {
    const { container, onValueChange } = renderCurrencyInput();

    fireEvent.change(screen.getByLabelText("price"), {
      target: { value: "-5" },
    });

    expect(container.querySelector("input")).toHaveValue("-5 IRR");
    expect(onValueChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: "-5" }),
    );
  });
});
