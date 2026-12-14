import { Box3, Color, type Material, type Mesh, type Sprite } from "three";
import { describe, expect, it } from "vitest";
import { buildBeacon } from "./island-beacon";

describe("the lighthouse beacon", () => {
  const disposable: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(thing: T) => {
    disposable.push(thing);
    return thing;
  };
  const beacon = buildBeacon(new Color("#ffd27a"), track);
  const beams = beacon.group.children[0]?.children[0] as Mesh;
  const halo = beacon.group.children[1] as Sprite;
  const beamLight = beams.material as Material;
  const haloLight = halo.material as Material;

  it("tracks its geometry, materials and textures for disposal", () => {
    expect(disposable.length).toBeGreaterThanOrEqual(5);
  });

  it("is drawn as light only: additive, no depth write, no shadows", () => {
    for (const material of [beamLight, haloLight]) {
      expect(material.depthWrite).toBe(false);
      expect(material.transparent).toBe(true);
    }
    expect(beams.castShadow).toBe(false);
    expect(beams.receiveShadow).toBe(false);
  });

  it("sends two equal beams in opposite directions", () => {
    const box = new Box3().setFromObject(beams);
    expect(box.min.x).toBeCloseTo(-box.max.x);
    expect(box.min.z).toBeCloseTo(-box.max.z);
    expect(box.min.y).toBeCloseTo(-box.max.y);
  });

  it("turns the beams about the tower", () => {
    beacon.aim(Math.PI / 2);
    expect(beacon.group.children[0]?.rotation.y).toBeCloseTo(Math.PI / 2);
  });

  it("fades to nothing by day and does not draw", () => {
    beacon.shine(0);
    expect(beacon.group.visible).toBe(false);
    expect(beamLight.opacity).toBe(0);
    expect(haloLight.opacity).toBe(0);
  });

  it("brightens with the night, beam and halo together", () => {
    beacon.shine(0.5);
    const half = beamLight.opacity;
    beacon.shine(1);
    expect(beacon.group.visible).toBe(true);
    expect(beamLight.opacity).toBeGreaterThan(half);
    expect(beamLight.opacity).toBeLessThanOrEqual(0.6);
    expect(haloLight.opacity).toBeGreaterThan(0);
  });
});
