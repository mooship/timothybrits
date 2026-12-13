import { describe, expect, it } from "vitest";
import { boatAt, footprint } from "./island-life";
import { LANDMARKS } from "./landmarks";
import {
  JETTY_LENGTH,
  jettySite,
  levelSpot,
  type Placement,
  planScenery,
  ROUTE_GAP,
  SCENERY_GAP,
  type SceneryKind,
  sceneryPlan,
  sceneryPoints,
} from "./scenery";
import { DEPTHS, heightAt, onBoard, SUMMIT } from "./terrain";

const KINDS: SceneryKind[] = [
  "jetty",
  "terrace-hut",
  "stall",
  "net-frame",
  "windmill",
  "washing-line",
  "summit-flag",
];
const plan = sceneryPlan();

describe("sceneryPlan", () => {
  it("finds room for every kind of prop, the same every time", () => {
    for (const kind of KINDS) expect(plan[kind], kind).toBeDefined();
    expect(sceneryPlan()).toBe(plan);
    expect(sceneryPoints()).toHaveLength(KINDS.length);
  });

  it("keeps every prop clear of every landmark and its pad, and of each other", () => {
    const entries = Object.entries(plan);
    for (const [kind, spot] of entries) {
      if (kind === "summit-flag") continue;
      for (const landmark of LANDMARKS) {
        expect(
          Math.hypot(spot.x - landmark.x, spot.y - landmark.y),
          `${kind} and ${landmark.id}`
        ).toBeGreaterThan(SCENERY_GAP);
      }
    }
    entries.forEach(([a, one], i) => {
      for (const [b, other] of entries.slice(i + 1)) {
        expect(
          Math.hypot(one.x - other.x, one.y - other.y),
          `${a} and ${b}`
        ).toBeGreaterThan(0.09);
      }
    });
  });

  it("stands everything but the jetty on dry, level ground", () => {
    for (const [kind, spot] of Object.entries(plan)) {
      expect(heightAt(spot.x, spot.y), kind).toBeGreaterThan(-0.02);
      if (kind === "jetty") continue;
      const { low, high } = footprint(spot.x, spot.y, 0.025);
      expect(low, kind).toBe(high);
    }
  });

  it("puts the flag on the summit", () => {
    expect(plan["summit-flag"]).toMatchObject({ x: SUMMIT[0], y: SUMMIT[1] });
  });

  it("runs the jetty from dry land out to the shallows, clear of the boat and the open water", () => {
    const spot = plan.jetty;
    if (!spot) throw new Error("There is no jetty");
    expect(heightAt(spot.x, spot.y)).toBeLessThanOrEqual(0.01);
    const tip: [number, number] = [
      spot.x + Math.cos(spot.heading) * JETTY_LENGTH,
      spot.y - Math.sin(spot.heading) * JETTY_LENGTH,
    ];
    const depth = heightAt(...tip);
    expect(depth).toBeLessThan(0);
    expect(depth).toBeGreaterThan(DEPTHS[1]);
    expect(onBoard(tip)).toBe(true);
    for (let i = 0; i < 360; i++) {
      const { x, z } = boatAt(i / 360);
      expect(Math.hypot(x - tip[0], z - tip[1])).toBeGreaterThan(ROUTE_GAP);
    }
  });
});

describe("finding a place", () => {
  it("gives nothing when a kind has no room, and carries on with the rest", () => {
    expect(levelSpot(["harbour"], [5, 6], 0.03, [])).toBeUndefined();
    expect(jettySite([], [])).toBeUndefined();
    const everywhere: [number, number][] = [];
    for (let x = -1; x <= 1; x += 0.05)
      for (let y = -0.7; y <= 0.7; y += 0.05) everywhere.push([x, y]);
    expect(jettySite(["harbour", "house"], everywhere)).toBeUndefined();
    const flag = { x: 0, y: 0, heading: 0 };
    expect(
      planScenery([
        ["stall", () => undefined],
        ["summit-flag", () => flag],
      ])
    ).toEqual({ "summit-flag": flag });
  });

  it("hands each step the spots already taken", () => {
    const seen: number[] = [];
    const record =
      (spot: Placement | undefined) => (taken: readonly unknown[]) => {
        seen.push(taken.length);
        return spot;
      };
    planScenery([
      ["stall", record({ x: 1, y: 1, heading: 0 })],
      ["windmill", record(undefined)],
    ]);
    expect(seen).toEqual([0, 1]);
  });

  it("keeps a jetty away from spots already taken", () => {
    const free = jettySite(["harbour"], []);
    if (!free) throw new Error("There is no free coast at the harbour");
    const next = jettySite(["harbour"], [[free.x, free.y]]);
    expect(next).not.toEqual(free);
  });
});
