/**
The island's height field. One field drives both drawings: the contour map in
`Island.astro` is traced from it (see `contours.ts`) and the 3D model in
`src/scripts/island-3d.ts` is built from the same heights, so the two cannot
drift apart.

Coordinates are in island units: x runs from -1 (west) to 1 (east) and y from
-ISLAND_DEPTH (north) to ISLAND_DEPTH (south). A height of 0 is the coastline.
*/

import { smooth } from "./ease";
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
shrink towards the summit, so its steps are thin there and the silhouette
reads as one smooth rise instead of a few tall tiers.
*/
export const LEVELS = [0, 0.1, 0.2, 0.3, 0.4, 0.48, 0.55, 0.61, 0.66] as const;

/** How thick the top terrace is: it ends this far above its level, below the summit. */
const TOP_GAP = 0.04;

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
The island's one soft hill, round about its summit and a little wider than it
is deep: a gentle shoulder rolling down to the shore with a rounded top. The
terraces are its contour rings.
*/
const MOUND = {
  x: 0.04,
  y: -0.06,
  radii: [0.8, 0.68],
  height: 0.7,
  skirt: { height: 0.16, spread: 1.3 },
} as const;

/** The top of the mound, the island's highest ground. */
export const SUMMIT: Point = [MOUND.x, MOUND.y];

/** Hills and noise fade out towards the summit, so its top stays smooth and the highest ground. */
const CALM_RADII = [0.3, 0.8] as const;

/** Away from the mound the sea floor drops: under water, the depth grows by this factor by the second radius. */
const SHELF = { deepening: 2.8, radii: [0.3, 0.72] } as const;

/**
Height of the mound alone at (x, y): a smooth, rounded crown on a wide, low
skirt that gives the island broad flats along the shore.
*/
function moundHeight(x: number, y: number): number {
  const reach = Math.hypot(
    (x - MOUND.x) / MOUND.radii[0],
    (y - MOUND.y) / MOUND.radii[1]
  );
  const crown = MOUND.height * (1 - clamp01(reach) ** 2) ** 2.4;
  const skirt =
    MOUND.skirt.height * smooth(1 - clamp01(reach / MOUND.skirt.spread));
  return crown + skirt;
}

/** Lower, rounder hills around the mound, and the hollows between them. */
const HILLS: readonly Hill[] = [
  { x: -0.45, y: 0.04, radius: 0.19, height: 0.23 },
  { x: -0.42, y: -0.14, radius: 0.13, height: 0.2 },
  { x: 0.56, y: -0.06, radius: 0.12, height: 0.2 },
  { x: 0.42, y: -0.2, radius: 0.15, height: 0.23 },
  { x: 0.66, y: 0.1, radius: 0.16, height: 0.31 },
  { x: 0.2, y: 0.14, radius: 0.18, height: 0.2 },
  { x: 0.08, y: 0.34, radius: 0.18, height: 0.3 },
  { x: -0.3, y: 0.3, radius: 0.15, height: 0.19 },
  { x: -0.62, y: 0.24, radius: 0.12, height: 0.19 },
  { x: -0.78, y: 0.32, radius: 0.09, height: 0.18 },
  { x: -0.18, y: -0.32, radius: 0.15, height: 0.15 },
  { x: 0.4, y: 0.4, radius: 0.13, height: -0.45 },
  { x: -0.5, y: -0.28, radius: 0.12, height: -0.3 },
  { x: 0.8, y: -0.36, radius: 0.06, height: 0.2 },
  { x: -0.86, y: -0.12, radius: 0.05, height: 0.18 },
];

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

const SEA_LEVEL_OFFSET = 0.12;
const ROUGHNESS = 0.07;

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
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
  let h = moundHeight(x, y) - SEA_LEVEL_OFFSET;
  const reach = Math.hypot(x - SUMMIT[0], y - SUMMIT[1]);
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
  h += rough * (0.2 + 0.8 * calm);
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
