/**
 * Money helpers for minor-unit amounts. The engine stores every price as an
 * integer in the workspace currency's minor units (`workspace.minorUnits`
 * carries the currency's minor-unit exponent, e.g. 1250 = 12.50 with
 * `minorUnits: 2`), so clients scale amounts without a currency table.
 */

function getScale(minorUnits: number): number {
  return 10 ** minorUnits;
}

/**
 * Formats a minor-unit amount as a localized currency string, e.g.
 * `formatMinorUnits(1250, "USD", 2)` → "$12.50". The workspace's
 * `minorUnits` is authoritative; pass the `Intl` locale tag explicitly
 * (e.g. the active locale's tag) — undefined uses the runtime default.
 */
function formatMinorUnits(
  amount: number,
  currency: string,
  minorUnits: number,
  locale?: string,
): string {
  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
  });

  return formatter.format(amount / getScale(minorUnits));
}

/**
 * The inverse of `formatMinorUnits` for input fields: returns the major-unit
 * decimal as a plain string (never currency-decorated), e.g.
 * `minorUnitsToInputString(1250, 2)` → "12.50".
 */
function minorUnitsToInputString(amount: number, minorUnits: number): string {
  return (amount / getScale(minorUnits)).toFixed(minorUnits);
}

/**
 * Parses a user-typed major-unit amount into integer minor units, e.g.
 * `parseMinorUnits("12.50", 2)` → 1250. Accepts both decimal separators
 * (`,`/`٫` normalize to `.`); returns `null` for anything that is not a
 * plain non-negative number (empty, signed, or non-numeric input).
 */
function parseMinorUnits(input: string, minorUnits: number): number | null {
  const normalized = input.trim().replace(/[,٫]/g, ".");

  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;

  return Math.round(Number(normalized) * getScale(minorUnits));
}

/**
 * The signed counterpart of `parseMinorUnits` for price *deltas* (modifier
 * price deltas are legal in either direction): an optional leading `-`/`+`
 * is accepted, everything else behaves exactly like `parseMinorUnits`.
 */
function parseSignedMinorUnits(input: string, minorUnits: number): number | null {
  const normalized = input.trim();

  const sign = normalized.startsWith("-") ? -1 : 1;
  const unsigned =
    normalized.startsWith("-") || normalized.startsWith("+")
      ? normalized.slice(1)
      : normalized;

  const parsed = parseMinorUnits(unsigned, minorUnits);

  return parsed === null ? null : sign * parsed;
}

/**
 * Formats a minor-unit *delta* (signed) as a localized currency string with
 * an explicit `+` for gains, e.g. `formatMinorUnitsDelta(50, "USD", 2)` →
 * "+$0.50"; zero renders without a sign.
 */
function formatMinorUnitsDelta(
  amount: number,
  currency: string,
  minorUnits: number,
  locale?: string,
): string {
  return (amount > 0 ? "+" : "") + formatMinorUnits(amount, currency, minorUnits, locale);
}

/**
 * Formats a minor-unit amount as a plain localized number with no currency
 * decoration — for tables that state the currency unit in their column
 * header instead of every cell, e.g. `formatMinorUnitsNumber(1250, 2)` →
 * "12.50".
 */
function formatMinorUnitsNumber(
  amount: number,
  minorUnits: number,
  locale?: string,
): string {
  const formatter = new Intl.NumberFormat(locale, {
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
  });

  return formatter.format(amount / getScale(minorUnits));
}

/**
 * Formats a minor-unit *delta* (signed) as a plain localized number with an
 * explicit `+` for gains and no currency decoration — for tables that state
 * the currency unit in their column header instead of every cell, e.g.
 * `formatMinorUnitsDeltaNumber(50, 2)` → "+0.50"; zero renders without a
 * sign.
 */
function formatMinorUnitsDeltaNumber(
  amount: number,
  minorUnits: number,
  locale?: string,
): string {
  const formatter = new Intl.NumberFormat(locale, {
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
  });

  return (amount > 0 ? "+" : "") + formatter.format(amount / getScale(minorUnits));
}

export {
  formatMinorUnits,
  formatMinorUnitsDelta,
  formatMinorUnitsDeltaNumber,
  formatMinorUnitsNumber,
  minorUnitsToInputString,
  parseMinorUnits,
  parseSignedMinorUnits,
};
