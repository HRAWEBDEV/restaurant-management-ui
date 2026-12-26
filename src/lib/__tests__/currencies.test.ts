import { expect, test } from "vitest";

import { getCurrencies } from "../currencies";

test("returns ISO 4217 codes with localized labels", () => {
  const options = getCurrencies("en");

  const usd = options.find((option) => option.code === "USD");

  expect(usd).toBeDefined();
  expect(usd?.label).toBe("USD — US Dollar");
});

test("localizes the labels per locale", () => {
  const faOptions = getCurrencies("fa");

  const eur = faOptions.find((option) => option.code === "EUR");

  expect(eur).toBeDefined();
  expect(eur?.label).toBe("EUR — یورو");
});

test("sorts the options by localized name", () => {
  const options = getCurrencies("en");
  const names = options.map((option) => option.label.split(" — ")[1]);

  const sorted = [...names].sort((a, b) => a.localeCompare(b, "en-US"));

  expect(names).toEqual(sorted);
});

test("caches the list per locale", () => {
  const first = getCurrencies("en");
  const second = getCurrencies("en");

  expect(second).toBe(first);
});
