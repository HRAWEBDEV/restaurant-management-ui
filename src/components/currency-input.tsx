"use client";

import * as React from "react";
import {
  NumericFormat,
  type NumberFormatValues,
  type NumericFormatProps,
} from "react-number-format";

import {
  InputGroup,
  InputGroupInput,
} from "@/components/ui/input-group";

type CurrencyInputProps = {
  /** The workspace currency code (e.g. "IRR"), shown inside the input. */
  currency: string;
  /** The currency's minor-unit exponent; caps the input's decimal places. */
  minorUnits: number;
  /** Whether the user may type a leading `-` (price deltas allow it). */
  allowNegative?: boolean;
  /** The controlled value: a plain major-unit decimal string (no currency). */
  value: string;
  onValueChange: (values: NumberFormatValues) => void;
} & Omit<
  NumericFormatProps,
  | "value"
  | "onValueChange"
  | "prefix"
  | "suffix"
  | "decimalScale"
  | "fixedDecimalScale"
  | "thousandSeparator"
  | "customInput"
  | "allowNegative"
>;

/**
 * A currency amount input built on react-number-format's `NumericFormat`.
 * Amounts are thousand-grouped (`12000000` → `12,000,000`), the workspace
 * currency is displayed inside the field (suffix), and the decimal scale
 * follows the currency's minor-unit exponent, so amounts always match what
 * the engine stores (integer minor units). The value flowing through
 * `onValueChange` stays a plain decimal string — `lib/format-money` turns
 * it into minor units.
 */
function CurrencyInput({
  currency,
  minorUnits,
  allowNegative = true,
  value,
  onValueChange,
  ...props
}: CurrencyInputProps) {
  return (
    <InputGroup>
      <NumericFormat
        value={value}
        onValueChange={onValueChange}
        customInput={InputGroupInput}
        decimalScale={minorUnits}
        thousandSeparator=","
        suffix={currency ? ` ${currency}` : undefined}
        allowNegative={allowNegative}
        {...props}
      />
    </InputGroup>
  );
}

export type { CurrencyInputProps };
export { CurrencyInput };
