import { localeNames, type Locale } from "@/internalization/localications";

/**
 * The currency catalog for currency pickers. Codes come from the runtime's
 * ISO-4217 list (`Intl.supportedValuesOf("currency")`) — the same set the
 * engine accepts for `workspace.currency` (`^[A-Z]{3}$`) — and the display
 * names are localized through `Intl.DisplayNames`, so no dictionary entries
 * are needed per locale.
 */
type CurrencyOption = {
  /** ISO 4217 code, e.g. "USD" — what the engine stores and validates. */
  code: string;
  /** Localized "CODE — Name" label, e.g. "USD — US Dollar". */
  label: string;
};

const CURRENCY_LABEL_SEPARATOR = " — ";

const currencyOptionsCache = new Map<Locale, CurrencyOption[]>();

/**
 * The currency options for a locale, sorted by localized name so the list
 * reads naturally in the active language. Cached per locale: the list is
 * static and rebuilding it (and `Intl.DisplayNames`) on every render of a
 * picker would be wasteful.
 */
function getCurrencies(locale: Locale): CurrencyOption[] {
  const cached = currencyOptionsCache.get(locale);

  if (cached) return cached;

  const tag = localeNames[locale].tag;
  const displayNames = new Intl.DisplayNames([tag], { type: "currency" });

  const options = Intl.supportedValuesOf("currency")
    .map((code) => ({
      code,
      name: displayNames.of(code) ?? code,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, tag))
    .map((currency) => ({
      code: currency.code,
      label: `${currency.code}${CURRENCY_LABEL_SEPARATOR}${currency.name}`,
    }));

  currencyOptionsCache.set(locale, options);

  return options;
}

export { getCurrencies };
export type { CurrencyOption };
