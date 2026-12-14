import { describe, expect, it } from "vitest";
import { BEACON_REST, BEACON_SECONDS, beaconAngle } from "./beacon";

describe("the beacon's angle", () => {
  it("starts at the rest angle, pointing out to sea", () => {
    expect(beaconAngle(0)).toBeCloseTo(BEACON_REST);
  });

  it("is half a turn on after half a period and back after a full one", () => {
    expect(beaconAngle(BEACON_SECONDS / 2)).toBeCloseTo(0);
    expect(beaconAngle(BEACON_SECONDS)).toBeCloseTo(BEACON_REST);
    expect(beaconAngle(BEACON_SECONDS * 3.25)).toBeCloseTo(
      beaconAngle(BEACON_SECONDS * 0.25)
    );
  });

  it("stays inside one turn", () => {
    for (let s = 0; s < 100; s += 1.7) {
      expect(beaconAngle(s)).toBeGreaterThanOrEqual(0);
      expect(beaconAngle(s)).toBeLessThan(2 * Math.PI);
    }
  });
});
