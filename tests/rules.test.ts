import { describe, expect, it } from "vitest";
import { fitsInDock, formatPeriod, isUpcoming, overlaps } from "../lib/rules";

const period = (start: string, end: string) => ({
  startDate: new Date(start),
  endDate: new Date(end),
});

describe("fitsInDock", () => {
  const dock = { maxLengthM: 200, maxDraftM: 8 };

  it("accepte un navire aux dimensions exactes du dock", () => {
    expect(fitsInDock({ lengthM: 200, draftM: 8 }, dock)).toBe(true);
  });
  it("refuse un navire trop long", () => {
    expect(fitsInDock({ lengthM: 200.1, draftM: 5 }, dock)).toBe(false);
  });
  it("refuse un tirant d'eau trop grand", () => {
    expect(fitsInDock({ lengthM: 100, draftM: 8.1 }, dock)).toBe(false);
  });
});

describe("isUpcoming", () => {
  const slot = period("2030-06-10", "2030-06-20");

  it("accepte un créneau futur", () => {
    expect(isUpcoming(slot, new Date("2030-06-09"))).toBe(true);
  });
  it("refuse un créneau déjà commencé", () => {
    expect(isUpcoming(slot, new Date("2030-06-10"))).toBe(false);
  });
});

describe("overlaps", () => {
  const march = period("2030-03-01", "2030-03-10");

  it.each([
    ["avant", period("2030-02-01", "2030-02-28"), false],
    ["après", period("2030-03-11", "2030-03-20"), false],
    ["à cheval sur la fin", period("2030-03-05", "2030-03-20"), true],
    ["contenue", period("2030-03-03", "2030-03-04"), true],
    ["même jour de fin et de début", period("2030-03-10", "2030-03-20"), true],
  ])("période %s", (_name, other, expected) => {
    expect(overlaps(march, other)).toBe(expected);
    expect(overlaps(other, march)).toBe(expected);
  });
});

describe("formatPeriod", () => {
  it("affiche les jours en UTC, au format français", () => {
    expect(formatPeriod(period("2030-03-01", "2030-03-10"))).toBe("01/03/2030 → 10/03/2030");
  });
});
