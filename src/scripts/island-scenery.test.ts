import { Box3, Group, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { sceneryPlan } from "../lib/scenery";
import type { Kit } from "./island-kit";
import { buildFence, buildScenery } from "./island-scenery";

const material = () => new MeshStandardMaterial();
const kit: Kit = {
  wall: material(),
  washes: [material(), material(), material()],
  roof: material(),
  stone: material(),
  glass: material(),
  window: material(),
  band: material(),
  lamp: material(),
  wood: material(),
  pin: material(),
  gem: material(),
  leaf: material(),
  banner: {
    top: material(),
    bottom: material(),
    fringe: material(),
    band: material(),
    edge: material(),
    hoist: material(),
  },
};
const track = <T extends { dispose(): void }>(thing: T) => thing;

describe("the scenery", () => {
  const scenery = buildScenery(kit, track, 0.044);

  it("builds a prop for every spot the plan finds, each a few merged meshes", () => {
    expect(scenery.stands.map(({ kind }) => kind).sort()).toEqual(
      Object.keys(sceneryPlan()).sort()
    );
    for (const { object, kind } of scenery.stands) {
      expect(object.children.length, kind).toBeGreaterThan(0);
      expect(object.children.length, kind).toBeLessThanOrEqual(8);
      expect(new Box3().setFromObject(object).isEmpty(), kind).toBe(false);
    }
  });

  it("turns the windmill's sails about their hub, so a quarter turn looks the same", () => {
    const mill = scenery.stands.find(({ kind }) => kind === "windmill")
      ?.object as Group;
    scenery.animate(0, 1);
    mill.updateMatrixWorld(true);
    const start = new Box3().setFromObject(mill);
    scenery.animate(Math.PI / 2 / 0.45, 1);
    mill.updateMatrixWorld(true);
    const quarter = new Box3().setFromObject(mill);
    expect(quarter.min.distanceTo(start.min)).toBeLessThan(1e-6);
    expect(quarter.max.distanceTo(start.max)).toBeLessThan(1e-6);
  });

  it("keeps everything that moves out of the shadow map", () => {
    const moving = new Group();
    moving.add(scenery.aloft, scenery.smoke);
    moving.traverse((object) => {
      if ("castShadow" in object) expect(object.castShadow).toBe(false);
    });
  });

  it("moves the balloon and the birds with the show and lets them grow in with the island", () => {
    scenery.animate(0, 1);
    const before = scenery.aloft.children.map((child) =>
      child.position.clone()
    );
    scenery.animate(40, 1);
    const after = scenery.aloft.children.map((child) => child.position);
    expect(after[0]?.equals(before[0] as never)).toBe(false);
    scenery.animate(40, 0);
    expect(scenery.aloft.children[0]?.scale.x).toBeLessThan(0.01);
  });

  it("ties the pier's length to the plan, so the tip the plan checked is the tip built", () => {
    const pier = scenery.stands.find(({ kind }) => kind === "jetty");
    const reach = new Box3().setFromObject(pier?.object as Group).max.x;
    expect(reach).toBeGreaterThan(0.08);
    expect(reach).toBeLessThan(0.1);
  });
});

describe("buildFence", () => {
  it("is one mesh that rings the rectangle", () => {
    const fence = buildFence(kit, track, [0.08, 0.05]);
    expect(fence.children).toHaveLength(1);
    const box = new Box3().setFromObject(fence);
    expect(box.max.x - box.min.x).toBeCloseTo(0.08, 2);
    expect(box.max.z - box.min.z).toBeCloseTo(0.05, 2);
  });
});
