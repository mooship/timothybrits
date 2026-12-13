import { describe, expect, it } from "vitest";
import { FLOWS, flowPoints, flowWidth } from "./flows";
import { LANDMARKS } from "./landmarks";
import { craterLip, heightAt, PAD_RADII, SUMMIT } from "./terrain";

describe("the rock flows", () => {
  it("run from the crater's lip down the flank, on land the whole way", () => {
    expect(FLOWS.length).toBeGreaterThan(0);
    for (const flow of FLOWS) {
      const points = flowPoints(flow);
      const [first, ...rest] = points;
      const last = points.at(-1);
      expect(first && last).toBeTruthy();
      if (!first || !last) continue;
      expect(
        Math.hypot(first[0] - SUMMIT[0], first[1] - SUMMIT[1])
      ).toBeCloseTo(craterLip(), 1);
      for (const [x, y] of rest) expect(heightAt(x, y)).toBeGreaterThan(0.1);
      expect(heightAt(first[0], first[1])).toBeGreaterThan(
        heightAt(last[0], last[1]) + 0.2
      );
    }
  });

  it("keep clear of every landmark's pad", () => {
    for (const flow of FLOWS) {
      for (const [x, y] of flowPoints(flow)) {
        for (const landmark of LANDMARKS) {
          expect(
            Math.hypot(x - landmark.x, y - landmark.y),
            landmark.id
          ).toBeGreaterThan(PAD_RADII[1]);
        }
      }
    }
  });

  it("start on the side the first view looks at", () => {
    for (const flow of FLOWS) {
      const [x, y] = flowPoints(flow).at(-1) ?? SUMMIT;
      expect(y).toBeGreaterThan(SUMMIT[1]);
      expect(Math.abs(x - SUMMIT[0])).toBeLessThan(0.4);
    }
  });

  it("are the same every time and thin out downhill", () => {
    const flow = FLOWS[0];
    if (!flow) throw new Error("There are no flows");
    expect(flowPoints(flow)).toEqual(flowPoints(flow));
    expect(flowWidth(flow, 0)).toBeGreaterThan(flowWidth(flow, 1));
    expect(flowWidth(flow, 1)).toBeGreaterThan(0);
  });
});
