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

export {
  formatMinorUnits,
  minorUnitsToInputString,
  parseMinorUnits,
};
