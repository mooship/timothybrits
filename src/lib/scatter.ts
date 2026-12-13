import type { Point } from "./geometry";
import { LANDMARKS, type LandmarkId } from "./landmarks";
import { heightAt, ISLAND_DEPTH, ISLAND_WIDTH } from "./terrain";

const ALL = LANDMARKS.map(({ id }) => id);
const CLUSTER = ["harbour", "house", "greenhouse", "keep"] as const;

/** The landmarks each kind of ground cover is scattered near, so it gathers round the settled places. */
export const GROWS_NEAR = {
  trees: ALL,
  tufts: ALL,
  blooms: ALL,
  pans: ["harbour", "house", "keep"],
  fields: CLUSTER,
  cottages: CLUSTER,
} as const satisfies Record<string, readonly LandmarkId[]>;

/** Trees grow from just above the waterline to the middle slopes. */
export const TREE_HEIGHTS = [0.03, 0.4] as const;
const TREE_REACH = 0.24;
/** The default space kept between spots, and from every landmark. */
const SPOT_GAP = 0.055;
const LANDMARK_GAP = 0.085;
const STEP = 0.015;

/** Tufts of scrub and flowers grow up the slopes, a little higher than the trees. */
export const TUFT_HEIGHTS = [0.05, 0.5] as const;

/** Small fields lie on the broad, level terraces of the middle slopes. */
export const FIELD_HEIGHTS = [0.15, 0.4] as const;

/** Pale flats lie on the coast, clear of the shore line and the first terrace's edge. */
export const PAN_HEIGHTS = [0.035, 0.095] as const;

/**
Up to `count` spots near the given points: on land between `heights` (low land
by default), clear of every landmark, of the spots in `avoid` and of each
other by `gap`, nearest first or spread across the ground. The same every time.
*/
export function scatterSpots(
  near: readonly Point[],
  count: number,
  {
    heights = TREE_HEIGHTS,
    avoid = [],
    gap = SPOT_GAP,
    order = "nearest",
  }: {
    heights?: readonly [number, number];
    avoid?: readonly Point[];
    gap?: number;
    /** `nearest` fills the ground round the places first; `scattered` picks spots across all of it in a fixed shuffled order. */
    order?: "nearest" | "scattered";
  } = {}
): Point[] {
  const reach = (x: number, y: number) =>
    Math.min(...near.map(([nx, ny]) => Math.hypot(x - nx, y - ny)));
  const candidates: { spot: Point; distance: number }[] = [];
  for (let x = -ISLAND_WIDTH / 2; x <= ISLAND_WIDTH / 2; x += STEP) {
    for (let y = -ISLAND_DEPTH; y <= ISLAND_DEPTH; y += STEP) {
      const distance = reach(x, y);
      if (distance > TREE_REACH) continue;
      const height = heightAt(x, y);
      if (height < heights[0] || height > heights[1]) continue;
      const clear =
        LANDMARKS.every(
          (landmark) =>
            Math.hypot(x - landmark.x, y - landmark.y) > LANDMARK_GAP
        ) && avoid.every(([ax, ay]) => Math.hypot(x - ax, y - ay) > gap);
      if (clear) candidates.push({ spot: [x, y], distance });
    }
  }
  const shuffle = ([x, y]: Point) => {
    const value = Math.sin(x * 91.7 + y * 47.3) * 43758.5453;
    return value - Math.floor(value);
  };
  candidates.sort(
    order === "nearest"
      ? (a, b) => a.distance - b.distance
      : (a, b) => shuffle(a.spot) - shuffle(b.spot)
  );
  const spots: Point[] = [];
  for (const { spot } of candidates) {
    if (spots.length === count) break;
    const apart = spots.every(
      ([sx, sy]) => Math.hypot(spot[0] - sx, spot[1] - sy) > gap
    );
    if (apart) spots.push(spot);
  }
  return spots;
}
