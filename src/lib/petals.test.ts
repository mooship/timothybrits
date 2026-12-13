import { describe, expect, it } from "vitest";
import { isPetalSeason, PETAL_PASS_SECONDS, petal } from "./petals";

describe("isPetalSeason", () => {
  it("is true in October and November", () => {
    expect(isPetalSeason(new Date(2026, 9, 1))).toBe(true);
    expect(isPetalSeason(new Date(2026, 10, 30))).toBe(true);
  });

  it("is false in the other months", () => {
    expect(isPetalSeason(new Date(2026, 8, 30))).toBe(false);
    expect(isPetalSeason(new Date(2026, 11, 1))).toBe(false);
  });
});

describe("petal", () => {
  it("spreads petals evenly across the width", () => {
    expect(petal(0, 4).left).toBe(12.5);
    expect(petal(3, 4).left).toBe(87.5);
  });

  it("keeps drift and size in range", () => {
    for (let i = 0; i < 40; i++) {
      const p = petal(i, 40);
      expect(Math.abs(p.drift)).toBeLessThanOrEqual(5);
      expect(p.size).toBeGreaterThanOrEqual(9);
      expect(p.size).toBeLessThanOrEqual(14);
    }
  });

  it("lands every petal within one short pass (WCAG 2.2.2)", () => {
    expect(PETAL_PASS_SECONDS).toBeLessThanOrEqual(5);
    for (let i = 0; i < 40; i++) {
      const p = petal(i, 40);
      expect(p.delay).toBeGreaterThanOrEqual(0);
      expect(p.duration).toBeGreaterThan(2);
      expect(p.delay + p.duration).toBeLessThanOrEqual(PETAL_PASS_SECONDS);
    }
  });

  it("gives the same layout every time", () => {
    expect(petal(5, 14)).toEqual(petal(5, 14));
  });
});
