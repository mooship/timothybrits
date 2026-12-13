/**
The island's height field. One field drives both drawings: the contour map in
`Island.astro` is traced from it (see `contours.ts`) and the 3D model in
`src/scripts/island-3d.ts` is built from the same heights, so the two cannot
drift apart.

Coordinates are in island units: x runs from -1 (west) to 1 (east) and y from
-ISLAND_DEPTH (north) to ISLAND_DEPTH (south). A height of 0 is the coastline.
*/

import type { Point } from "./geometry";
import { LANDMARKS } from "./landmarks";

export const ISLAND_DEPTH = 0.7;
export const ISLAND_WIDTH = 2;

/** The sea the island sits in, a little larger than the island on every side. */
const BOARD_MARGIN = 0.04;
export const BOARD = {
  width: ISLAND_WIDTH + 2 * BOARD_MARGIN,
  depth: 2 * ISLAND_DEPTH + 2 * BOARD_MARGIN,
} as const;

/** Whether a point on the sea's plane lies on the board, at least `inset` inside its edge. */
export function onBoard([x, z]: Point, inset = 0): boolean {
  return (
    Math.abs(x) < BOARD.width / 2 - inset &&
    Math.abs(z) < BOARD.depth / 2 - inset
  );
}

/**
Contour levels, from the coastline up. Each one is a filled band. The gaps
shrink on the cone's upper slope, so its steps are thin there and the
silhouette reads as one smooth rise instead of a few tall tiers.
*/
export const LEVELS = [
  0, 0.12, 0.24, 0.36, 0.44, 0.51, 0.57, 0.63, 0.68, 0.73, 0.77,
] as const;

/** How thick the top terrace is: it ends this far above its level, below the rim. */
const TOP_GAP = 0.05;

/** Where terrace `count` (1 is the coast's) begins. */
export function terraceFloor(count: number): number {
  return LEVELS[count - 1] as number;
}

/** Where terrace `count` ends: the next level, or `TOP_GAP` above the last. 0 is the sea's surface. */
export function terraceTop(count: number): number {
  return LEVELS[count] ?? (LEVELS.at(-1) as number) + TOP_GAP;
}

/** Depth lines offshore. */
export const DEPTHS = [-0.05, -0.12] as const;

interface Hill {
  x: number;
  y: number;
  radius: number;
  height: number;
}

/**
The island's one great cone, round about its summit: a long, gentle skirt that
steepens towards the top. The terraces are its contour rings, so a ring is
narrower the higher it is.
*/
const CONE = { x: 0.06, y: -0.1, radius: 0.72, height: 1.465, steepness: 1.7 };

/** The middle of the cone, and of the crater cut into its top. */
export const SUMMIT: Point = [CONE.x, CONE.y];

/**
The bowl cut into the cone's top: a flat floor out to `floorRadius`, walls
that climb to the rim at `radius`, and a floor `depth` below the rim. The rim
is a ring and the highest ground on the island.
*/
export const CRATER = {
  radius: 0.16,
  floorRadius: 0.07,
  depth: 0.17,
} as const;

/** Hills and noise fade out towards the summit, so the cone is round and its crater clean. */
const CALM_RADII = [0.25, 0.7] as const;

/** Away from the cone the sea floor drops: under water, the depth grows by this factor by the second radius. */
const SHELF = { deepening: 1.4, radii: [0.4, 0.8] } as const;

/** Height of the cone alone, a distance `reach` from its middle. */
function coneHeight(reach: number): number {
  return CONE.height * Math.max(0, 1 - reach / CONE.radius) ** CONE.steepness;
}

/** Lower, rounder hills around the cone, and the hollows between them. */
const HILLS: readonly Hill[] = [
  { x: -0.45, y: 0.04, radius: 0.19, height: 0.34 },
  { x: -0.42, y: -0.14, radius: 0.13, height: 0.3 },
  { x: 0.56, y: -0.06, radius: 0.12, height: 0.3 },
  { x: 0.42, y: -0.2, radius: 0.15, height: 0.34 },
  { x: 0.66, y: 0.1, radius: 0.16, height: 0.46 },
  { x: 0.2, y: 0.14, radius: 0.18, height: 0.3 },
  { x: 0.08, y: 0.34, radius: 0.18, height: 0.44 },
  { x: -0.3, y: 0.3, radius: 0.15, height: 0.28 },
  { x: -0.62, y: 0.24, radius: 0.12, height: 0.28 },
  { x: -0.78, y: 0.32, radius: 0.09, height: 0.26 },
  { x: -0.18, y: -0.32, radius: 0.15, height: 0.22 },
  { x: 0.4, y: 0.4, radius: 0.13, height: -0.45 },
  { x: -0.5, y: -0.28, radius: 0.12, height: -0.3 },
  { x: 0.8, y: -0.36, radius: 0.06, height: 0.3 },
  { x: -0.86, y: -0.12, radius: 0.05, height: 0.26 },
];

const SEA_LEVEL_OFFSET = 0.12;
const ROUGHNESS = 0.07;

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Smooth value noise in the range 0 to 1, the same on every run. */
export function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = smooth(x - xi);
  const ty = smooth(y - yi);
  const top = hash(xi, yi) * (1 - tx) + hash(xi + 1, yi) * tx;
  const bottom = hash(xi, yi + 1) * (1 - tx) + hash(xi + 1, yi + 1) * tx;
  return top * (1 - ty) + bottom * ty;
}

/** The ground under a landmark is levelled flat out to this far, then blends back into the slope by the second. */
export const PAD_RADII = [0.065, 0.1] as const;

const OUTER_PAD_SQUARED = PAD_RADII[1] ** 2;

function rawHeight(x: number, y: number): number {
  let h = -SEA_LEVEL_OFFSET;
  const reach = Math.hypot(x - CONE.x, y - CONE.y);
  if (reach >= CRATER.radius) {
    h += coneHeight(reach);
  } else {
    const rim = coneHeight(CRATER.radius);
    const wall = clamp01(
      (reach - CRATER.floorRadius) / (CRATER.radius - CRATER.floorRadius)
    );
    h += rim - CRATER.depth * (1 - smooth(wall));
  }
  const calm = smooth(
    clamp01((reach - CALM_RADII[0]) / (CALM_RADII[1] - CALM_RADII[0]))
  );
  for (const hill of HILLS) {
    const d2 = (x - hill.x) ** 2 + (y - hill.y) ** 2;
    h += calm * hill.height * Math.exp(-d2 / hill.radius ** 2);
  }
  const rough =
    (valueNoise(x * 5 + 10, y * 5 + 10) - 0.5) * 2 * ROUGHNESS +
    (valueNoise(x * 13 + 3, y * 13 + 7) - 0.5) * ROUGHNESS;
  h += rough * (0.3 + 0.7 * calm);
  if (h < 0) {
    h *=
      1 +
      SHELF.deepening *
        smooth(
          clamp01((reach - SHELF.radii[0]) / (SHELF.radii[1] - SHELF.radii[0]))
        );
  }
  const edge = Math.max(
    Math.abs(x) / (ISLAND_WIDTH / 2),
    Math.abs(y) / ISLAND_DEPTH
  );
  if (edge > 0.8) h -= (edge - 0.8) * 4;
  return h;
}

/**
The middle of the terrace each landmark stands on, where the ground is levelled
so the model has a flat pad and never hangs over a step.
*/
function padHeights(): { x: number; y: number; height: number }[] {
  return LANDMARKS.map(({ x, y }) => {
    const terrace = terraceAt(rawHeight(x, y));
    const floor = terraceFloor(terrace);
    return { x, y, height: (floor + terraceTop(terrace)) / 2 };
  });
}

let pads: ReturnType<typeof padHeights> | undefined;

/** Height of the island at a point. Negative is sea. */
export function heightAt(x: number, y: number): number {
  let h = rawHeight(x, y);
  pads ??= padHeights();
  for (const pad of pads) {
    const dx = x - pad.x;
    const dy = y - pad.y;
    if (dx * dx + dy * dy >= OUTER_PAD_SQUARED) continue;
    const reach = Math.hypot(dx, dy);
    const t = clamp01((reach - PAD_RADII[0]) / (PAD_RADII[1] - PAD_RADII[0]));
    h += (pad.height - h) * (1 - smooth(t));
  }
  return h;
}

/** How many contour levels lie at or below a height: 0 in the sea, 7 at the top. */
export function terraceAt(height: number): number {
  return LEVELS.filter((level) => height >= level).length;
}

/**
How far from the summit the top terrace begins inside the crater: the ground
under this radius is the bowl's floor and walls, and above it is the rim. The
ring's average is used, so noise does not move it.
*/
let lip: number | undefined;
export function craterLip(): number {
  if (lip !== undefined) return lip;
  const top = LEVELS.at(-1) as number;
  const around = (reach: number) => {
    let total = 0;
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      total += heightAt(
        SUMMIT[0] + reach * Math.cos(angle),
        SUMMIT[1] + reach * Math.sin(angle)
      );
    }
    return total / 24;
  };
  let inner: number = CRATER.floorRadius;
  let outer: number = CRATER.radius;
  for (let i = 0; i < 20; i++) {
    const middle = (inner + outer) / 2;
    if (around(middle) < top) inner = middle;
    else outer = middle;
  }
  lip = outer;
  return outer;
}
