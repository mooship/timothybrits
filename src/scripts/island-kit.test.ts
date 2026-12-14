import { Box3, type Mesh, MeshStandardMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { LANDMARKS } from "../lib/landmarks";
import { domeAngle } from "../lib/observatory";
import {
  animateBuilding,
  building,
  cottage,
  DOME_NAME,
  FLAME_NAME,
  FOOTPRINT,
  KEEP_FLAG_NAME,
  type Kit,
  TONGUE_NAME,
} from "./island-kit";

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

const panes = (icon: Parameters<typeof building>[0]) => {
  let count = 0;
  building(icon, kit).traverse((object) => {
    if ((object as Mesh).material === kit.window) count++;
  });
  return count;
};

describe("the landmark models", () => {
  it("stay within their footprint", () => {
    for (const { icon } of LANDMARKS) {
      const box = new Box3().setFromObject(building(icon, kit));
      const reach = Math.max(
        Math.hypot(box.min.x, box.min.z),
        Math.hypot(box.max.x, box.max.z)
      );
      expect(reach, icon).toBeLessThan(FOOTPRINT * 1.6);
    }
  });

  it("give the plainer buildings more than one pane", () => {
    for (const icon of [
      "library",
      "workshop",
      "observatory",
      "house",
      "keep",
    ] as const)
      expect(panes(icon), icon).toBeGreaterThanOrEqual(2);
  });

  it("keep the cottages to four meshes, with a door and panes, none casting but the walls and roof", () => {
    const home = cottage(kit.washes[0], kit, 3);
    expect(home.children).toHaveLength(4);
    expect(home.children.map((c) => (c as Mesh).material)).toContain(
      kit.window
    );
    expect(home.children.filter((c) => c.castShadow)).toHaveLength(2);
  });
});

describe("animateBuilding", () => {
  it("ruffles the keep's flag, and gives the same cloth at the same time", () => {
    const keep = building("keep", kit);
    const cloth = keep.getObjectByName(KEEP_FLAG_NAME);
    animateBuilding(keep, 0);
    const first = cloth?.rotation.y;
    animateBuilding(keep, 1.1);
    expect(cloth?.rotation.y).not.toBe(first);
    animateBuilding(keep, 0);
    expect(cloth?.rotation.y).toBe(first);
    cloth?.traverse((part) => expect(part.castShadow).toBe(false));
  });

  it("does not ruffle in step with the summit flag", () => {
    const keep = building("keep", kit);
    animateBuilding(keep, 0);
    expect(keep.getObjectByName(KEEP_FLAG_NAME)?.rotation.y).not.toBeCloseTo(
      Math.sin(0) * 0.28
    );
  });

  it("turns the observatory's dome about the building's centre and leaves the walls", () => {
    const observatory = building("observatory", kit);
    const dome = observatory.getObjectByName(DOME_NAME);
    expect(dome?.position).toEqual(new Vector3());
    animateBuilding(observatory, 0);
    expect(dome?.rotation.y).toBe(0);
    animateBuilding(observatory, 33);
    expect(dome?.rotation.y).toBe(domeAngle(33));
    expect(dome?.rotation.y).toBeGreaterThan(0);
    expect(observatory.rotation.y).toBe(0);
    /* Only the bare hemisphere, which looks the same at every angle, keeps its shadow. */
    dome?.traverse((part) => {
      const round = (part as Mesh).geometry?.type === "SphereGeometry";
      expect(part.castShadow, part.type).toBe(round);
    });
  });

  it("flickers the campfire's flame on its base, with no shadow, and the tongue out of step", () => {
    const camp = building("camp", kit);
    const flame = camp.getObjectByName(FLAME_NAME);
    const tongue = camp.getObjectByName(TONGUE_NAME);
    expect(flame?.position.y).toBe(0);
    animateBuilding(camp, 0);
    const first = flame?.scale.y;
    animateBuilding(camp, 0.7);
    expect(flame?.scale.y).not.toBe(first);
    expect(flame?.scale.y).toBeGreaterThan(0.8);
    expect(tongue?.scale.y).not.toBe(flame?.scale.y);
    animateBuilding(camp, 0);
    expect(flame?.scale.y).toBe(first);
    flame?.traverse((part) => expect(part.castShadow).toBe(false));
  });

  it("holds the dome at the start's angle at the reduced-motion time", () => {
    const observatory = building("observatory", kit);
    animateBuilding(observatory, 120);
    const turned = observatory.getObjectByName(DOME_NAME)?.rotation.y ?? 0;
    expect(Math.cos(turned)).toBeCloseTo(1, 10);
  });

  it("leaves a model with nothing to move alone", () => {
    expect(() => animateBuilding(building("house", kit), 5)).not.toThrow();
  });
});
