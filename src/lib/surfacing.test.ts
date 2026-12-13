import { describe, expect, it } from "vitest";
import { boatAt } from "./island-life";
import { LANDMARKS } from "./landmarks";
import {
  BODY_HALF,
  countdown,
  FIRST_WINDOW,
  firstDelay,
  GAP_WINDOW,
  nextGap,
  openWater,
  planSurfacing,
  REACH,
  ROUTE_CLEAR,
  SURFACING,
  stillPose,
  whalePose,
} from "./surfacing";
import { DEPTHS, heightAt } from "./terrain";
import { seededRandom } from "./three-body";

const DEEP = DEPTHS[1];

const ROUTE = Array.from({ length: 360 }, (_, i) => boatAt(i / 360));

function nearestBoat(x: number, z: number): number {
  return Math.min(...ROUTE.map((boat) => Math.hypot(boat.x - x, boat.z - z)));
}

describe("the schedule", () => {
  it("first surfaces 20 to 60 seconds after the island is raised", () => {
    expect(FIRST_WINDOW).toEqual([20, 60]);
    for (let seed = 0; seed < 200; seed++) {
      const delay = firstDelay(seededRandom(seed));
      expect(delay).toBeGreaterThanOrEqual(20);
      expect(delay).toBeLessThan(60);
    }
  });

  it("then leaves several minutes between surfacings", () => {
    expect(GAP_WINDOW[0]).toBeGreaterThanOrEqual(180);
    for (let seed = 0; seed < 200; seed++) {
      const gap = nextGap(seededRandom(seed));
      expect(gap).toBeGreaterThanOrEqual(GAP_WINDOW[0]);
      expect(gap).toBeLessThan(GAP_WINDOW[1]);
    }
  });

  it("is the same for the same seed and spreads across the window", () => {
    expect(firstDelay(seededRandom(9))).toBe(firstDelay(seededRandom(9)));
    const delays = Array.from({ length: 100 }, (_, seed) =>
      firstDelay(seededRandom(seed))
    );
    expect(Math.min(...delays)).toBeLessThan(30);
    expect(Math.max(...delays)).toBeGreaterThan(50);
  });
});

describe("countdown", () => {
  it("counts down only while it runs", () => {
    const timer = countdown(10_000);
    expect(timer.left(0)).toBe(10_000);
    timer.run(1000);
    expect(timer.left(4000)).toBe(7000);
    timer.pause(4000);
    expect(timer.left(60_000)).toBe(7000);
    timer.run(60_000);
    expect(timer.left(62_000)).toBe(5000);
  });

  it("ignores a second run or pause in a row", () => {
    const timer = countdown(10_000);
    timer.run(0);
    timer.run(5000);
    expect(timer.left(6000)).toBe(4000);
    timer.pause(6000);
    timer.pause(9000);
    expect(timer.left(9000)).toBe(4000);
  });

  it("never goes below zero", () => {
    const timer = countdown(1000);
    timer.run(0);
    expect(timer.left(5000)).toBe(0);
  });
});

describe("openWater", () => {
  const spots = openWater();

  it("has places to surface", () => {
    expect(spots.length).toBeGreaterThan(10);
  });

  it("keeps the whole swim in the deep outer water on the board", () => {
    for (const [x, z] of spots) {
      expect(heightAt(x, z)).toBeLessThan(DEEP);
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2;
        expect(
          heightAt(x + REACH * Math.cos(angle), z + REACH * Math.sin(angle))
        ).toBeLessThan(DEEP);
      }
      expect(Math.abs(x) + REACH).toBeLessThan(1.04);
      expect(Math.abs(z) + REACH).toBeLessThan(0.74);
    }
  });

  it("stays clear of the boat's route and every landmark", () => {
    for (const [x, z] of spots) {
      expect(nearestBoat(x, z)).toBeGreaterThan(ROUTE_CLEAR);
      for (const landmark of LANDMARKS)
        expect(Math.hypot(landmark.x - x, landmark.y - z)).toBeGreaterThan(0.2);
    }
  });

  // The search grid starts at the front line itself, so a spot may sit exactly on it.
  it("keeps to the front of the island, where the first view looks", () => {
    for (const [, z] of spots) expect(z).toBeGreaterThanOrEqual(-0.2);
  });

  it("is built once", () => {
    expect(openWater()).toBe(spots);
  });
});

describe("planSurfacing", () => {
  it("is the same for the same seed and differs between seeds", () => {
    expect(planSurfacing(seededRandom(3))).toEqual(
      planSurfacing(seededRandom(3))
    );
    const starts = new Set(
      Array.from({ length: 40 }, (_, seed) => {
        const plan = planSurfacing(seededRandom(seed));
        return `${plan.x.toFixed(3)} ${plan.z.toFixed(3)}`;
      })
    );
    expect(starts.size).toBeGreaterThan(10);
  });

  it("swims in open water, clear of the coast and the boat, from start to end", () => {
    for (let seed = 0; seed < 25; seed++) {
      const plan = planSurfacing(seededRandom(seed));
      for (let t = 0; t <= SURFACING.seconds; t += 0.5) {
        const { x, z } = whalePose(plan, t);
        expect(heightAt(x, z)).toBeLessThan(DEEP);
        expect(nearestBoat(x, z)).toBeGreaterThan(BODY_HALF + 0.04);
      }
    }
  });
});

describe("whalePose", () => {
  const plan = planSurfacing(seededRandom(11));
  const seconds = Array.from(
    { length: Math.round(SURFACING.seconds * 20) + 1 },
    (_, i) => i / 20
  );
  const shown = seconds.filter((t) => whalePose(plan, t).shown);

  it("starts and ends under the water", () => {
    expect(whalePose(plan, 0).shown).toBe(false);
    expect(whalePose(plan, SURFACING.seconds).shown).toBe(false);
    expect(whalePose(plan, -3).shown).toBe(false);
    expect(whalePose(plan, SURFACING.seconds + 10).shown).toBe(false);
  });

  it("is in view for about six seconds, in one go", () => {
    const first = shown[0] as number;
    const last = shown.at(-1) as number;
    expect(last - first).toBeGreaterThan(5);
    expect(last - first).toBeLessThan(7);
    expect(shown.length).toBe(Math.round((last - first) * 20) + 1);
  });

  it("rises nose first, arches its back, and dives tail last", () => {
    const early = whalePose(plan, shown[0] as number);
    const mid = whalePose(plan, SURFACING.seconds / 2);
    const late = whalePose(plan, shown.at(-1) as number);
    expect(early.pitch).toBeGreaterThan(0.2);
    expect(Math.abs(mid.pitch)).toBeLessThan(0.05);
    expect(late.pitch).toBeLessThan(-0.2);
    expect(mid.y).toBeGreaterThan(early.y);
    expect(mid.y).toBeGreaterThan(late.y);
  });

  it("bends its back most at the top of the arch", () => {
    const top = whalePose(plan, SURFACING.seconds / 2).arch;
    expect(top).toBeGreaterThan(0.3);
    expect(whalePose(plan, 0).arch).toBeCloseTo(0, 6);
    expect(whalePose(plan, SURFACING.seconds * 0.2).arch).toBeLessThan(top);
  });

  it("dips its fluke as it dives", () => {
    expect(whalePose(plan, 1).fluke).toBe(0);
    expect(whalePose(plan, SURFACING.seconds * 0.85).fluke).toBeGreaterThan(
      0.2
    );
  });

  it("blows a small spout once, near the top of the rise", () => {
    const spouting = seconds.filter((t) => whalePose(plan, t).spout > 0);
    expect(spouting.length).toBeGreaterThan(0);
    expect(spouting[0]).toBeGreaterThan(1);
    expect(spouting.at(-1)).toBeLessThan(SURFACING.seconds / 2 + 1);
    for (const t of spouting) expect(whalePose(plan, t).shown).toBe(true);
    expect(
      Math.max(...seconds.map((t) => whalePose(plan, t).spout))
    ).toBeGreaterThan(0.99);
  });

  it("swims forward along its heading", () => {
    const start = whalePose(plan, 0);
    const end = whalePose(plan, SURFACING.seconds);
    expect(
      (end.x - start.x) * Math.cos(plan.heading) -
        (end.z - start.z) * Math.sin(plan.heading)
    ).toBeCloseTo(SURFACING.travel, 6);
    expect(end.heading).toBe(plan.heading);
  });
});

describe("stillPose", () => {
  it("is a calm arched back with no spout, in the water and in view", () => {
    const plan = planSurfacing(seededRandom(5));
    const pose = stillPose(plan);
    expect(pose.shown).toBe(true);
    expect(pose.spout).toBe(0);
    expect(pose.fluke).toBe(0);
    expect(pose.arch).toBeGreaterThan(0.3);
    expect(Math.abs(pose.pitch)).toBeLessThan(0.05);
  });
});
