import { describe, expect, it } from "vitest";
import { bowlAt, layerBase, layerThickness, RISE, rise, topAt } from "./layers";
import { LEVELS, terraceTop } from "./terrain";

const STEPS = [0, 0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99, 1];

describe("the model's layers", () => {
  it("scale the terrain's heights, so a layer is as thick as its band", () => {
    expect(rise(0)).toBe(0);
    LEVELS.forEach((level, index) => {
      expect(layerBase(index)).toBeCloseTo(level * RISE, 10);
      expect(layerThickness(index)).toBeCloseTo(
        (terraceTop(index + 1) - level) * RISE,
        10
      );
      expect(layerBase(index) + layerThickness(index)).toBeCloseTo(
        rise(index + 1),
        10
      );
    });
  });

  it("stack with no gap and no overlap once risen", () => {
    LEVELS.slice(1).forEach((_, index) => {
      expect(layerBase(index + 1)).toBeCloseTo(
        layerBase(index) + layerThickness(index),
        10
      );
    });
  });

  it("have the top of each terrace at its full height when risen, and every layer on the ground at the start", () => {
    LEVELS.forEach((_, index) => {
      expect(topAt(index + 1, 1)).toBeCloseTo(rise(index + 1), 10);
      expect(topAt(index + 1, 0)).toBeCloseTo(layerThickness(index), 10);
    });
  });

  it("only ever rise, and the top terrace stands clear of the one below once the rise is under way", () => {
    for (const count of [2, 5, LEVELS.length]) {
      let last = -Infinity;
      for (const eased of STEPS) {
        expect(topAt(count, eased)).toBeGreaterThanOrEqual(last);
        last = topAt(count, eased);
      }
    }
    for (const eased of STEPS.filter((step) => step >= 0.5)) {
      for (let count = 2; count <= LEVELS.length; count++) {
        expect(topAt(count, eased)).toBeGreaterThan(topAt(count - 1, eased));
      }
    }
  });

  it("keep the dark rock streaks within the gap between the thickest and thinnest layer of the terraces they lie on during the rise", () => {
    const thicknesses = LEVELS.map((_, index) => layerThickness(index));
    const slack = Math.max(...thicknesses) - Math.min(...thicknesses);
    for (const eased of STEPS) {
      for (let count = 1; count <= LEVELS.length; count++) {
        const streak = (rise(count) - rise(1)) * eased + rise(1);
        expect(Math.abs(streak - topAt(count, eased))).toBeLessThanOrEqual(
          slack + 1e-9
        );
      }
    }
  });
});

describe("bowlAt", () => {
  const floor = 7;
  it("puts the floor on the top of its terrace and the lip on the top terrace at every step of the rise", () => {
    for (const eased of STEPS) {
      const { floorTop, lipRise } = bowlAt(floor, eased);
      expect(floorTop).toBeCloseTo(topAt(floor, eased), 10);
      expect(floorTop + lipRise).toBeCloseTo(topAt(LEVELS.length, eased), 10);
    }
  });

  it("is the full depth of the bowl when risen", () => {
    expect(bowlAt(floor, 1).lipRise).toBeCloseTo(
      rise(LEVELS.length) - rise(floor),
      10
    );
  });
});
