import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { flicker } from "../lib/campfire";
import type { FlagRole } from "../lib/flag";
import type { LandmarkIcon } from "../lib/landmarks";
import { domeAngle } from "../lib/observatory";
import { cssColour, type Track } from "./three-helpers";

/** What the house's spinning marker is called in the scene, so the loop can find it again. */
export const MARKER_NAME = "marker";

/** What the keep's flag cloth and the observatory's dome are called in their models, so the loop can find and move them. */
export const KEEP_FLAG_NAME = "keep-flag";
export const DOME_NAME = "observatory-dome";
/** The campfire's flame, a group standing on the fire's base, and its smaller second tongue. */
export const FLAME_NAME = "campfire-flame";
export const TONGUE_NAME = "campfire-tongue";

/** The materials the landmark models are made of, one per token. */
export interface Kit {
  wall: Material;
  /** The three pastel washes the houses are painted in, besides the whitewash. */
  washes: readonly [Material, Material, Material];
  roof: Material;
  stone: Material;
  glass: Material;
  window: Material;
  band: Material;
  lamp: Material;
  wood: Material;
  pin: Material;
  gem: Material;
  leaf: Material;
  /** The cloth of the summit flag, painted on both faces, one material for each part of the pattern. */
  banner: Record<FlagRole, Material>;
}

/** Half the width of the widest model, in island units: the ground under this circle sets where it stands. */
export const S = 0.016;
export const FOOTPRINT = S * 3.4;
/** How far a model's base sits into the ground, so its faces never share a plane with the terrain. */
export const SINK = 0.0006;

/**
A small coloured model for each landmark, so the place reads at a glance:
a striped lighthouse, a library with columns, a workshop with a chimney, a
domed observatory with its telescope out, a tent by a campfire, broken
columns, a house under the marker, a keep with a flag, a glasshouse with
its beds and a signpost whose arms point off the island. Houses are whitewashed or in a pastel wash, under tiled roofs. The model stands at y = 0 and faces the front of the board (+z).
*/
export function building(icon: LandmarkIcon, kit: Kit): Group {
  const group = new Group();
  const add = (
    geometry: BufferGeometry,
    material: Material,
    x = 0,
    y = 0,
    z = 0
  ) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number) =>
    new BoxGeometry(S * w, S * h, S * d);
  const post = (r: number, h: number, sides = 8) =>
    new CylinderGeometry(S * r, S * r, S * h, sides);
  const gable = (w: number, h: number, d: number) =>
    new ConeGeometry(S * 0.71, S * h, 4, 1).rotateY(Math.PI / 4).scale(w, 1, d);
  switch (icon) {
    case "lighthouse":
      add(
        new CylinderGeometry(S * 1.25, S * 1.9, S * 8, 12),
        kit.wall,
        0,
        S * 4
      );
      // Each red band hugs the tapering tower, a hair proud of it.
      for (const y of [2.2, 5.2]) {
        const radius = (h: number) => 1.95 - (0.65 * h) / 8;
        add(
          new CylinderGeometry(
            S * radius(y + 0.6),
            S * radius(y - 0.6),
            S * 1.2,
            12
          ),
          kit.band,
          0,
          S * y
        );
      }
      add(post(1.9, 0.3, 12), kit.stone, 0, S * 8.15);
      add(post(1.05, 1.4, 10), kit.lamp, 0, S * 9);
      add(new ConeGeometry(S * 1.4, S * 1.4, 12), kit.band, 0, S * 10.4);
      add(box(2.4, 1.8, 2), kit.wall, S * 2.6, S * 0.9, S * 0.4);
      add(gable(2.8, 1, 2.4), kit.roof, S * 2.6, S * 2.3, S * 0.4);
      break;
    case "library":
      add(box(7.4, 0.5, 4.8), kit.stone, 0, S * 0.25);
      add(box(6.6, 3, 3.6), kit.washes[0], 0, S * 2, -S * 0.3);
      for (const x of [-2.6, -0.9, 0.9, 2.6]) {
        add(post(0.32, 2.8), kit.stone, S * x, S * 1.9, S * 1.9);
      }
      add(box(6.8, 0.4, 4.6), kit.stone, 0, S * 3.5, S * 0.1);
      add(gable(7.2, 1.6, 4.8), kit.roof, 0, S * 4.5, S * 0.1);
      add(box(1, 1.2, 0.1), kit.window, -S * 1.8, S * 2, S * 1.52);
      add(box(1, 1.2, 0.1), kit.window, S * 1.8, S * 2, S * 1.52);
      for (const side of [-1, 1]) {
        add(box(0.1, 1.2, 1), kit.window, side * S * 3.32, S * 2, -S * 0.3);
      }
      add(box(3.4, 0.35, 1.2), kit.stone, 0, S * 0.1, S * 3.1);
      add(post(0.12, 2.4, 5), kit.wood, 0, S * 6.2, 0);
      add(box(1.2, 0.8, 0.08), kit.band, S * 0.65, S * 7, 0);
      break;
    case "workshop":
      add(box(6, 3, 4), kit.washes[1], 0, S * 1.5);
      add(gable(6.6, 1.8, 4.6), kit.roof, 0, S * 3.9);
      add(box(1, 3.4, 1), kit.stone, S * 2, S * 3.9, -S * 1);
      add(box(2, 2.2, 0.15), kit.wood, -S * 1, S * 1.1, S * 2.02);
      add(box(1.2, 1, 0.1), kit.window, S * 1.7, S * 1.8, S * 2.02);
      add(box(0.1, 1, 1.2), kit.window, -S * 3.02, S * 1.8);
      // A waterwheel turning against the side wall: a rim, four spokes and a small trough.
      add(
        new CylinderGeometry(S * 1.15, S * 1.15, S * 0.5, 12).rotateZ(
          Math.PI / 2
        ),
        kit.wood,
        S * 3.35,
        S * 1.2
      );
      for (const turn of [0, Math.PI / 2]) {
        add(box(0.2, 2.6, 0.3), kit.stone, S * 3.62, S * 1.2).rotation.x = turn;
      }
      add(box(1.4, 0.3, 0.7), kit.glass, S * 3.35, S * 2.5);
      break;
    case "observatory": {
      add(post(2.7, 2.6, 18), kit.wall, 0, S * 1.3);
      // Two panes on the wall's flat facets, either side of the door.
      for (const turn of [-1, 1]) {
        const angle = (turn * (Math.PI * 5)) / 18;
        add(
          box(0.8, 0.9, 0.1),
          kit.window,
          Math.sin(angle) * S * 2.69,
          S * 1.5,
          Math.cos(angle) * S * 2.69
        ).rotation.y = angle;
      }
      // The dome, with its telescope and slit, is its own group on the wall's axis, and turns now and then.
      const dome = new Group();
      dome.name = DOME_NAME;
      group.add(dome);
      const onDome = (
        geometry: BufferGeometry,
        material: Material,
        x: number,
        y: number,
        z: number
      ) => {
        const part = add(geometry, material, x, y, z);
        part.castShadow = false;
        dome.add(part);
        return part;
      };
      /* The bare hemisphere is symmetric about the axis it turns on, so its shadow never changes and it keeps it; the scope and slit do not. */
      onDome(
        new SphereGeometry(S * 2.6, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
        kit.stone,
        0,
        S * 2.6,
        0
      ).castShadow = true;
      onDome(post(0.42, 3.6, 10), kit.pin, 0, S * 4.4, S * 1.1).rotation.x =
        0.7;
      add(box(1.1, 1.8, 0.15), kit.wood, 0, S * 0.9, S * 2.7);
      onDome(box(0.5, 2.7, 0.2), kit.pin, 0, S * 4.2, S * 2.3).rotation.x = 0.7;
      for (const x of [-2, -1, 0, 1, 2]) {
        add(post(0.08, 0.9, 4), kit.stone, S * x, S * 0.45, S * 3.3);
      }
      add(box(4.4, 0.12, 0.12), kit.stone, 0, S * 0.9, S * 3.3);
      break;
    }
    case "camp":
      add(
        new ConeGeometry(S * 2.6, S * 3.2, 4).rotateY(Math.PI / 4),
        kit.band,
        -S * 0.8,
        S * 1.6
      );
      add(post(0.18, 6, 5), kit.wood, S * 2.6, S * 3);
      add(box(1.8, 1.1, 0.12), kit.pin, S * 3.5, S * 5.4);
      {
        const flame = new Group();
        flame.name = FLAME_NAME;
        flame.position.set(S * 1.4, 0, S * 2.2);
        const main = add(new ConeGeometry(S * 0.55, S * 0.9, 6), kit.lamp);
        const tongue = add(new ConeGeometry(S * 0.32, S * 0.7, 6), kit.lamp);
        tongue.name = TONGUE_NAME;
        main.position.set(0, S * 0.45, 0);
        tongue.position.set(S * 0.22, S * 0.35, S * 0.1);
        for (const part of [main, tongue]) {
          part.castShadow = false;
          flame.add(part);
        }
        group.add(flame);
      }
      for (const turn of [0.4, -0.5]) {
        add(post(0.22, 2, 6), kit.wood, S * 1.4, S * 0.2, S * 2.2).rotation.set(
          Math.PI / 2,
          0,
          turn
        );
      }
      break;
    case "ruins":
      add(box(6.6, 0.6, 3.6), kit.stone, 0, S * 0.3);
      add(post(0.75, 5.4), kit.stone, -S * 2.4, S * 3.3);
      add(post(0.75, 2.2), kit.stone, 0, S * 1.7);
      add(post(0.75, 6.2), kit.stone, S * 2.4, S * 3.7);
      add(box(4.2, 0.8, 1.6), kit.stone, -S * 1.2, S * 6.4);
      add(post(0.75, 3.6), kit.stone, S * 0.4, S * 1.35, S * 2.6).rotation.z =
        Math.PI / 2;
      break;
    case "house": {
      add(box(4.4, 3, 3.6), kit.washes[2], 0, S * 1.5);
      add(gable(4.9, 2, 4.1), kit.roof, 0, S * 4);
      add(box(0.9, 1.8, 0.12), kit.wood, 0, S * 0.9, S * 1.82);
      add(box(0.9, 0.9, 0.1), kit.window, -S * 1.4, S * 1.7, S * 1.82);
      add(box(0.9, 0.9, 0.1), kit.window, S * 1.4, S * 1.7, S * 1.82);
      add(box(1.4, 0.2, 0.5), kit.stone, 0, S * 0.1, S * 2.05);
      for (const side of [-1, 1]) {
        add(box(0.1, 0.9, 0.9), kit.window, side * S * 2.22, S * 1.7, S * 0.3);
      }
      add(box(0.7, 2, 0.7), kit.stone, S * 1.3, S * 4.4, -S * 0.8);
      const marker = new Group();
      marker.name = MARKER_NAME;
      marker.position.y = S * 7;
      marker.add(
        add(new ConeGeometry(S * 0.9, S * 1.6, 4), kit.gem, 0, S * 0.8),
        add(
          new ConeGeometry(S * 0.9, S * 1.6, 4).rotateX(Math.PI),
          kit.gem,
          0,
          -S * 0.8
        )
      );
      group.add(marker);
      break;
    }
    case "keep": {
      add(box(4, 6, 4), kit.stone, 0, S * 3);
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        add(box(1.1, 1.2, 1.1), kit.stone, x * S * 1.45, S * 6.6, z * S * 1.45);
      }
      add(box(0.9, 1.6, 0.12), kit.wood, 0, S * 0.8, S * 2.02);
      add(box(1.5, 0.2, 0.5), kit.stone, 0, S * 0.1, S * 2.25);
      add(box(0.6, 1, 0.1), kit.window, 0, S * 3.9, S * 2.02);
      add(box(0.1, 1, 0.6), kit.window, S * 2.02, S * 3.4);
      add(box(0.1, 1, 0.6), kit.window, -S * 2.02, S * 3.4);
      add(post(0.14, 3.4, 5), kit.wood, 0, S * 7.7);
      // The cloth hangs from the pole on its own pivot, so the loop can ruffle it like the summit flag.
      const cloth = new Group();
      cloth.name = KEEP_FLAG_NAME;
      cloth.position.y = S * 8.6;
      group.add(cloth);
      for (const [geometry, material, x, z] of [
        [box(2.4, 1.3, 0.1), kit.pin, 1.2, 0],
        [box(0.9, 0.5, 0.1), kit.lamp, 0.6, 0.02],
      ] as const) {
        const part = add(geometry, material, S * x, 0, S * z);
        part.castShadow = false;
        cloth.add(part);
      }
      break;
    }
    case "greenhouse":
      add(
        new CylinderGeometry(
          S * 2.2,
          S * 2.2,
          S * 5.4,
          12,
          1,
          false,
          0,
          Math.PI
        ).rotateZ(Math.PI / 2),
        kit.glass
      );
      for (const x of [-2.7, -0.9, 0.9, 2.7]) {
        add(
          new CylinderGeometry(
            S * 2.25,
            S * 2.25,
            S * 0.15,
            12,
            1,
            true,
            0,
            Math.PI
          ).rotateZ(Math.PI / 2),
          kit.wall,
          S * x
        );
      }
      for (const x of [-1.6, 1.6]) {
        add(box(2.4, 0.5, 1.1), kit.wood, S * x, S * 0.25, S * 3);
        add(box(2.2, 0.3, 0.9), kit.leaf, S * x, S * 0.6, S * 3);
        add(
          new SphereGeometry(S * 0.32, 6, 4),
          kit.band,
          S * (x - 0.6),
          S * 0.95,
          S * 3
        );
        add(
          new SphereGeometry(S * 0.32, 6, 4),
          kit.washes[0],
          S * (x + 0.2),
          S * 1,
          S * 3.1
        );
        add(
          new SphereGeometry(S * 0.3, 6, 4),
          kit.washes[1],
          S * (x + 0.8),
          S * 0.92,
          S * 2.9
        );
      }
      for (const x of [-1.4, 0, 1.4]) {
        add(new SphereGeometry(S * 0.7, 6, 4), kit.leaf, S * x, S * 0.9, 0);
      }
      break;
    case "signpost": {
      add(box(1.8, 0.6, 1.8), kit.stone, 0, S * 0.3);
      add(post(0.28, 7, 6), kit.wood, 0, S * 3.5);
      add(new ConeGeometry(S * 0.4, S * 0.6, 6), kit.roof, 0, S * 7.3);
      // Three arms at different headings, each a board with a pointed end.
      for (const [y, heading, material] of [
        [6.1, 0.4, kit.washes[0]],
        [5, 2.6, kit.band],
        [3.9, -1.2, kit.washes[1]],
      ] as const) {
        const arm = new Group();
        arm.position.y = S * y;
        arm.rotation.y = heading;
        for (const geometry of [
          box(3, 0.75, 0.16).translate(S * 1.7, 0, 0),
          new CylinderGeometry(S * 0.44, S * 0.44, S * 0.16, 3)
            .rotateX(Math.PI / 2)
            .rotateZ(Math.PI / 2)
            .translate(S * 3.4, 0, 0),
        ]) {
          const mesh = new Mesh(geometry, material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          arm.add(mesh);
        }
        group.add(arm);
      }
      break;
    }
  }
  return group;
}

/** What stirs in a model: the keep's flag ruffles, the observatory's dome now and then turns and the campfire's flame flickers. Call with a fixed time to leave both still. */
export function animateBuilding(model: Group, seconds: number): void {
  const flag = model.getObjectByName(KEEP_FLAG_NAME);
  if (flag) flag.rotation.y = Math.sin(seconds * 1.3 + 1.9) * 0.28;
  const dome = model.getObjectByName(DOME_NAME);
  if (dome) dome.rotation.y = domeAngle(seconds);
  const flame = model.getObjectByName(FLAME_NAME);
  if (flame) {
    const lick = flicker(seconds);
    flame.scale.set(2 - lick, lick, 2 - lick);
    flame.rotation.set(
      Math.sin(seconds * 3.1 + 0.6) * 0.07,
      0,
      Math.sin(seconds * 4.3) * 0.07
    );
  }
  const tongue = model.getObjectByName(TONGUE_NAME);
  if (tongue) {
    const lick = flicker(seconds, 1.7);
    tongue.scale.set(2 - lick, lick, 2 - lick);
  }
}

const COTTAGE_WALL = new BoxGeometry(S * 2.8, S * 2.1, S * 2.4).translate(
  0,
  S * 1.05,
  0
);
const COTTAGE_ROOF = new ConeGeometry(S * 1.9, S * 0.8, 4, 1)
  .rotateY(Math.PI / 4)
  .scale(1, 1, 0.86)
  .translate(0, S * 2.5, 0);

/** The door and the sills of a cottage, in one geometry, and its panes in another, shared by every cottage. */
const COTTAGE_DOOR = mergeGeometries([
  new BoxGeometry(S * 0.55, S * 1.05, S * 0.1).translate(
    -S * 0.6,
    S * 0.525,
    S * 1.2
  ),
  new BoxGeometry(S * 0.75, S * 0.08, S * 0.2).translate(
    S * 0.65,
    S * 0.96,
    S * 1.2
  ),
]);
const COTTAGE_PANES = mergeGeometries([
  new BoxGeometry(S * 0.55, S * 0.5, S * 0.1).translate(
    S * 0.65,
    S * 1.25,
    S * 1.2
  ),
  new BoxGeometry(S * 0.1, S * 0.5, S * 0.55).translate(S * 1.4, S * 1.25, 0),
]);

/** A small house in a wash, under a tiled hip roof, with a door, a sill and two panes, turned to face a different way each time. */
export function cottage(wash: Material, kit: Kit, index: number): Group {
  const group = new Group();
  for (const [geometry, material] of [
    [COTTAGE_WALL, wash],
    [COTTAGE_ROOF, kit.roof],
    [COTTAGE_DOOR, kit.wood],
    [COTTAGE_PANES, kit.window],
  ] as const) {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = material === wash || material === kit.roof;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.rotation.y = index * 1.3;
  return group;
}

/** The materials every model is made of, read from the page's tokens so they follow the colour scheme. */
export function buildMaterials(stage: Element, track: Track) {
  const matte = (name: string, roughness = 0.85, flatShading = true) =>
    track(
      new MeshStandardMaterial({
        color: cssColour(stage, name),
        roughness,
        flatShading,
      })
    );
  const cloth = (name: string) =>
    track(
      new MeshStandardMaterial({
        color: cssColour(stage, name),
        roughness: 0.9,
        side: DoubleSide,
      })
    );
  const lampColour = cssColour(stage, "--model-lamp");
  const glow = (name: string) =>
    track(
      new MeshStandardMaterial({
        color: cssColour(stage, name),
        emissive: lampColour,
        emissiveIntensity: 0,
        roughness: 0.5,
      })
    );
  const lamp = glow("--model-lamp");
  const panes = glow("--model-glass");
  const kit: Kit = {
    wall: matte("--model-wall"),
    washes: [
      matte("--model-wash-1"),
      matte("--model-wash-2"),
      matte("--model-wash-3"),
    ],
    roof: matte("--model-roof"),
    stone: matte("--model-stone", 0.95),
    glass: track(
      new MeshStandardMaterial({
        color: cssColour(stage, "--model-glass"),
        roughness: 0.2,
        transparent: true,
        opacity: 0.75,
      })
    ),
    window: panes,
    band: matte("--model-band"),
    lamp,
    wood: matte("--tree-trunk", 0.9),
    pin: matte("--pin", 0.6, false),
    gem: matte("--marker", 0.4, false),
    leaf: matte("--tuft-leaf"),
    banner: {
      top: cloth("--banner-top"),
      bottom: cloth("--banner-bottom"),
      fringe: cloth("--banner-fringe"),
      band: cloth("--banner-band"),
      edge: cloth("--banner-edge"),
      hoist: cloth("--banner-hoist"),
    },
  };
  return { matte, kit, lamp, panes, lampColour };
}
