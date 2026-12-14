import { describe, expect, it } from "vitest";
import { EMBERS, emberAt, flicker } from "./campfire";

const samples = Array.from({ length: 4000 }, (_, i) => i * 0.05);

describe("flicker", () => {
  it("stays within a gentle band and never goes negative", () => {
    for (const s of samples) {
      for (const phase of [0, 1.7]) {
        const f = flicker(s, phase);
        expect(f).toBeGreaterThan(0.8);
        expect(f).toBeLessThan(1.2);
      }
    }
  });

  it("averages close to 1 and really moves", () => {
    const values = samples.map((s) => flicker(s));
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    expect(mean).toBeCloseTo(1, 1);
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.1);
  });

  it("gives the same value for the same time, and differs by phase", () => {
    expect(flicker(3.3)).toBe(flicker(3.3));
    expect(flicker(3.3, 1.7)).not.toBe(flicker(3.3));
  });
});

describe("emberAt", () => {
  it("keeps every value in range for every ember", () => {
    for (let i = 0; i < EMBERS; i++) {
      for (const s of samples) {
        const { rise, drift, opacity } = emberAt(s, i);
        expect(rise).toBeGreaterThanOrEqual(0);
        expect(rise).toBeLessThan(1);
        expect(Math.abs(drift)).toBeLessThanOrEqual(1);
        expect(opacity).toBeGreaterThanOrEqual(0);
        expect(opacity).toBeLessThanOrEqual(1);
      }
    }
  });

  it("is dark at both ends of its rise and lit in the middle", () => {
    const start = emberAt(0, 0);
    expect(start.rise).toBe(0);
    expect(start.opacity).toBe(0);
    const middle = Math.max(...samples.map((s) => emberAt(s, 0).opacity));
    expect(middle).toBeGreaterThan(0.5);
  });

  it("keeps the embers out of step and gives the same answer twice", () => {
    expect(emberAt(5, 0).rise).not.toBe(emberAt(5, 1).rise);
    expect(emberAt(5, 2)).toEqual(emberAt(5, 2));
  });
});
