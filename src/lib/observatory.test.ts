import { describe, expect, it } from "vitest";
import {
  DOME_PERIOD,
  DOME_REST,
  DOME_TURN,
  DOME_TURN_LENGTH,
  domeAngle,
} from "./observatory";

describe("domeAngle", () => {
  it("rests at the start", () => {
    expect(domeAngle(0)).toBe(0);
    expect(domeAngle(DOME_REST - 1)).toBe(0);
  });

  it("turns through the whole angle during the turn, easing at both ends", () => {
    expect(domeAngle(DOME_REST + DOME_TURN_LENGTH)).toBeCloseTo(DOME_TURN, 10);
    const quarter = domeAngle(DOME_REST + DOME_TURN_LENGTH / 4);
    const half = domeAngle(DOME_REST + DOME_TURN_LENGTH / 2);
    expect(half).toBeCloseTo(DOME_TURN / 2, 10);
    expect(quarter).toBeLessThan(DOME_TURN / 4);
  });

  it("never moves backwards", () => {
    let last = 0;
    for (let seconds = 0; seconds <= DOME_PERIOD * 4; seconds += 0.25) {
      const angle = domeAngle(seconds);
      expect(angle).toBeGreaterThanOrEqual(last);
      last = angle;
    }
  });

  it("rests again after the turn, then repeats every cycle", () => {
    const after = DOME_REST + DOME_TURN_LENGTH;
    expect(domeAngle(after + 1)).toBeCloseTo(DOME_TURN, 10);
    expect(domeAngle(DOME_PERIOD - 0.001)).toBeCloseTo(DOME_TURN, 10);
    expect(domeAngle(DOME_PERIOD + 1)).toBeCloseTo(DOME_TURN, 10);
    expect(domeAngle(DOME_PERIOD + DOME_REST + 2)).toBeCloseTo(
      DOME_TURN + domeAngle(DOME_REST + 2),
      10
    );
  });

  it("is a whole number of full turns after two cycles, so a still frame matches the start", () => {
    expect(Math.cos(domeAngle(DOME_PERIOD * 2))).toBeCloseTo(1, 10);
    expect(Math.sin(domeAngle(DOME_PERIOD * 2))).toBeCloseTo(0, 10);
  });

  it("stands where it began at the moment motion-reduced visitors see (two cycles in)", () => {
    expect(domeAngle(120) % (2 * Math.PI)).toBeCloseTo(0);
  });
});
