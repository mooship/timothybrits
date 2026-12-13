import { Box3, Color, type Group, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { BODY_HALF } from "../lib/surfacing";
import {
  buildBlooms,
  buildCreature,
  buildTrees,
  buildTufts,
} from "./island-terrain";

describe("the large animal", () => {
  it("reaches as far from its origin as the swim planner assumes", () => {
    const { creature, dispose } = buildCreature({
      body: new Color(0x222222),
      belly: new Color(0xeeeeee),
      spout: new Color(0xffffff),
    });
    const box = new Box3().setFromObject(creature);
    const reach = Math.max(
      Math.abs(box.min.x),
      Math.abs(box.max.x),
      Math.abs(box.min.z),
      Math.abs(box.max.z)
    );
    expect(reach).toBeLessThanOrEqual(BODY_HALF);
    expect(reach).toBeGreaterThan(BODY_HALF * 0.85);
    dispose();
  });
});

describe("the trees", () => {
  const material = new MeshStandardMaterial();
  const spots: [number, number][] = [
    [0, 0],
    [0.1, 0],
    [0.2, 0],
  ];

  it("alternate a tall kind and a broad kind, each a trunk and one mesh of foliage", () => {
    const { trees, dispose } = buildTrees(spots, {
      trunk: material,
      frond: material,
      leaf: material,
    });
    expect(trees).toHaveLength(3);
    for (const tree of trees) expect(tree.children).toHaveLength(2);
    const tall = new Box3().setFromObject(trees[0] as Group).max.y;
    const broad = new Box3().setFromObject(trees[1] as Group).max.y;
    expect(tall).toBeGreaterThan(broad);
    dispose();
  });

  it("gives scrub and flowers one mesh each", () => {
    const scrub = buildTufts(spots, material);
    expect(scrub.tufts).toHaveLength(3);
    scrub.dispose();
    const flowers = buildBlooms(spots, [material, material]);
    expect(flowers.blooms).toHaveLength(3);
    flowers.dispose();
  });
});
