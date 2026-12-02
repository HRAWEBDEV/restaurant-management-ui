import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LocaleProvider } from "@/internalization/LocaleProvider";
import { Calendar } from "../calendar";

const jalaliMonthNames = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

describe("Calendar", () => {
  it("renders narrow Persian weekday headers for the fa locale", () => {
    const { container, unmount } = render(
      <LocaleProvider locale="fa">
        <Calendar />
      </LocaleProvider>,
    );

    const weekdays = [...container.querySelectorAll(".rdp-weekday")].map(
      (element) => element.textContent,
    );

    expect(weekdays).toEqual(["ش", "ی", "د", "س", "چ", "پ", "ج"]);
    unmount();
  });

  it("formats month dropdown options with long Jalali month names", () => {
    const { container, unmount } = render(
      <LocaleProvider locale="fa">
        <Calendar captionLayout="dropdown" defaultMonth={new Date(2026, 5, 1)} />
      </LocaleProvider>,
    );

    const monthSelect = container.querySelector("select");
    const labels = [...monthSelect!.options].map(
      (option) => option.textContent,
    );
    const selectedLabel =
      [...monthSelect!.options].find((option) => option.selected)
        ?.textContent ?? null;

    expect(labels).toEqual(jalaliMonthNames);
    expect(selectedLabel).toBe("خرداد");
    unmount();
  });

  it("renders narrow English weekday headers for the en locale", () => {
    const { container, unmount } = render(
      <LocaleProvider locale="en">
        <Calendar />
      </LocaleProvider>,
    );

    const weekdays = [...container.querySelectorAll(".rdp-weekday")].map(
      (element) => element.textContent,
    );

    expect(weekdays).toEqual(["S", "M", "T", "W", "T", "F", "S"]);
    unmount();
  });
});
