import { describe, expect, it } from "vitest";
import { FIELD_NOTE_MAX_LENGTH } from "./field-notes";
import {
  currentOccasion,
  LUNAR_NEW_YEAR,
  OCCASION_LINES,
  occasionOn,
  pretoriaDay,
} from "./occasions";

/** Midnight in Pretoria (UTC+2) at the start of `day`, as a UTC instant. */
const pretoriaMidnight = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`) - 2 * 60 * 60 * 1000);

describe("pretoriaDay", () => {
  it("is two hours ahead of UTC", () => {
    expect(pretoriaDay(new Date("2026-12-23T21:59:59Z"))).toEqual({
      year: 2026,
      day: "12-23",
    });
    expect(pretoriaDay(new Date("2026-12-23T22:00:00Z"))).toEqual({
      year: 2026,
      day: "12-24",
    });
  });

  it("turns the year at Pretoria's midnight", () => {
    expect(pretoriaDay(new Date("2026-12-31T22:00:00Z"))).toEqual({
      year: 2027,
      day: "01-01",
    });
  });
});

describe("occasionOn", () => {
  it.each([
    ["2027-03-26", "birthday"],
    ["2027-04-27", "freedom-day"],
    ["2027-06-16", "youth-day"],
    ["2027-09-24", "heritage-day"],
    ["2026-12-16", "reconciliation-day"],
    ["2026-12-24", "christmas"],
    ["2027-02-06", "lunar-new-year"],
    ["2030-02-03", "lunar-new-year"],
  ])("marks %s as %s from Pretoria's midnight", (day, occasion) => {
    expect(occasionOn(pretoriaMidnight(day))).toBe(occasion);
    expect(occasionOn(new Date(pretoriaMidnight(day).getTime() - 1))).not.toBe(
      occasion
    );
  });

  it("keeps Christmas from the 24th to the 26th", () => {
    for (const day of ["2026-12-24", "2026-12-25", "2026-12-26"]) {
      expect(occasionOn(new Date(`${day}T12:00:00Z`))).toBe("christmas");
    }
  });

  it("keeps Arbor Week from the 1st to the 7th of September", () => {
    for (let date = 1; date <= 7; date++) {
      const day = `2027-09-0${date}`;
      expect(occasionOn(new Date(`${day}T12:00:00Z`))).toBe("arbor-week");
    }
    expect(occasionOn(pretoriaMidnight("2027-09-01"))).toBe("arbor-week");
    expect(
      occasionOn(new Date(pretoriaMidnight("2027-09-01").getTime() - 1))
    ).toBeUndefined();
    expect(occasionOn(pretoriaMidnight("2027-09-08"))).toBeUndefined();
  });

  it("ends each day at Pretoria's midnight", () => {
    expect(occasionOn(pretoriaMidnight("2027-03-27"))).toBeUndefined();
    expect(
      occasionOn(new Date(pretoriaMidnight("2027-03-27").getTime() - 1))
    ).toBe("birthday");
    expect(occasionOn(pretoriaMidnight("2026-12-27"))).toBeUndefined();
  });

  it("is nothing on an ordinary day", () => {
    expect(occasionOn(new Date("2027-07-01T10:00:00Z"))).toBeUndefined();
  });

  it("knows Lunar New Year only on its own day", () => {
    expect(occasionOn(new Date("2028-02-06T10:00:00Z"))).toBeUndefined();
  });
});

describe("currentOccasion", () => {
  const ordinary = new Date("2027-07-01T10:00:00Z");
  const christmas = new Date("2026-12-25T10:00:00Z");

  it("previews any occasion from the query", () => {
    expect(currentOccasion(ordinary, "?occasion=heritage-day")).toBe(
      "heritage-day"
    );
  });

  it("can turn the day's own occasion off", () => {
    expect(currentOccasion(christmas, "?occasion=none")).toBeUndefined();
  });

  it("ignores a name it does not know, and keys that only look like one", () => {
    expect(currentOccasion(christmas, "?occasion=easter")).toBe("christmas");
    expect(currentOccasion(ordinary, "?occasion=toString")).toBeUndefined();
  });

  it("falls back to the day's own", () => {
    expect(currentOccasion(christmas, "")).toBe("christmas");
  });
});

describe("the lines and the table", () => {
  it("fits every line in the field note", () => {
    for (const line of Object.values(OCCASION_LINES)) {
      expect(line.length).toBeLessThanOrEqual(FIELD_NOTE_MAX_LENGTH);
    }
  });

  it("lists Lunar New Year for this year and the next", () => {
    const year = new Date().getFullYear();
    expect(LUNAR_NEW_YEAR[year + 1], "add the next years").toBeDefined();
  });

  it("keeps every Lunar New Year between 21 January and 20 February", () => {
    for (const day of Object.values(LUNAR_NEW_YEAR)) {
      expect(day >= "01-21" && day <= "02-20").toBe(true);
    }
  });
});
