import { faIR } from "date-fns-jalali/locale";
import { enUS } from "date-fns/locale";
import { describe, expect, it } from "vitest";

import { getDateFns } from "../date-fns";

describe("getDateFns", () => {
  it("returns the jalali date-fns object with faIR locale for fa", () => {
    const dateFns = getDateFns("fa");

    expect(dateFns.locale).toBe(faIR);
    expect(typeof dateFns.format).toBe("function");
    expect(typeof dateFns.formatDistance).toBe("function");
    expect(typeof dateFns.formatRelative).toBe("function");
    expect(typeof dateFns.isToday).toBe("function");
  });

  it("returns the gregorian date-fns object with enUS locale for en", () => {
    const dateFns = getDateFns("en");

    expect(dateFns.locale).toBe(enUS);
    expect(typeof dateFns.format).toBe("function");
    expect(typeof dateFns.formatDistance).toBe("function");
    expect(typeof dateFns.formatRelative).toBe("function");
    expect(typeof dateFns.isToday).toBe("function");
  });

  it("formats relative time with the active locale", () => {
    const { formatDistance } = getDateFns("fa");
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);

    expect(formatDistance(threeHoursAgo, new Date(), { addSuffix: true })).toBe(
      "حدود 3 ساعت قبل",
    );
  });
});
