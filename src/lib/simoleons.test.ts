import { describe, expect, it } from "vitest";
import { countUp, formatSimoleons } from "./simoleons";

describe("formatSimoleons", () => {
  it("writes the § sign and thousands commas", () => {
    expect(formatSimoleons(0)).toBe("§0");
    expect(formatSimoleons(1000)).toBe("§1,000");
    expect(formatSimoleons(1051000)).toBe("§1,051,000");
  });

  it("rounds to whole Simoleons", () => {
    expect(formatSimoleons(999.6)).toBe("§1,000");
  });
});

describe("countUp", () => {
  it("runs from the start to the end", () => {
    expect(countUp(0, 1000, 0)).toBe(0);
    expect(countUp(0, 1000, 1)).toBe(1000);
  });

  it("eases out, so it is past halfway at the midpoint", () => {
    expect(countUp(0, 1000, 0.5)).toBeGreaterThan(500);
  });

  it("clamps times outside 0 to 1", () => {
    expect(countUp(0, 1000, -1)).toBe(0);
    expect(countUp(0, 1000, 2)).toBe(1000);
  });
});
