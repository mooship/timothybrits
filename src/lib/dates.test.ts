import { describe, expect, it } from "vitest";
import { formatDate, formatMonthYear } from "./dates";

describe("formatDate", () => {
  it("formats a known date in en-ZA locale", () => {
    expect(formatDate(new Date("2024-03-15"))).toBe("15 March 2024");
  });

  it("formats the first day of a month correctly", () => {
    expect(formatDate(new Date("2024-01-01"))).toBe("1 January 2024");
  });

  it("formats a leap-year date correctly", () => {
    expect(formatDate(new Date("2024-02-29"))).toBe("29 February 2024");
  });
});

describe("formatMonthYear", () => {
  it("formats a known date in en-ZA locale", () => {
    expect(formatMonthYear(new Date("2024-03-15"))).toBe("March 2024");
  });

  it("omits the day even for the first of the month", () => {
    expect(formatMonthYear(new Date("2024-01-01"))).toBe("January 2024");
  });
});
