import { heightAt, LANDMARKS, type Point, traceContours } from "./island";

/**
The raised island's colour for each contour layer, from the beach to the
summit, as token names in tokens.css. The flat map keeps its survey tints.
*/
export const TROPIC_LAYERS = [
  "--tropic-sand",
  "--tropic-grass",
  "--tropic-jungle",
  "--tropic-jungle",
  "--tropic-canopy",
  "--tropic-rock",
  "--tropic-peak",
] as const;

/**
How far from the coast, in island units, each band of water ends: the foam
line, the shallows and the middle depth. Open water lies beyond the last.
*/
export const SHORE_BANDS = [0.012, 0.045, 0.1] as const;

/**
How far out the chart measures the distance to the coast: a little past the
last band's edge, so nothing further needs measuring. Coast segments are kept
in square buckets this wide, and a point looks only in the nine around it.
*/
export const SHORE_REACH = 0.12;

/**
The sea's slow lap against the shore: every band's edge moves in and out by
`amplitude`, a full swing every `seconds`, in a swell `wavelength` long that
rolls in from open water.
*/
export const LAP = { amplitude: 0.004, seconds: 7, wavelength: 0.16 } as const;

/** The distance from a point to the segment from a to b. */
function segmentDistance(
  x: number,
  y: number,
  [ax, ay]: Point,
  [bx, by]: Point
) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.min(
    1,
    Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))
  );
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/**
The distance to the coast under each texel of a `columns` by `rows` chart
covering a `width` by `depth` sea centred on the island, negative on land and
capped at `SHORE_REACH`, so the bands drawn from it ring every coast at an even
distance. Distances are measured on a grid `coarse` times coarser and blended
between samples, for a fraction of the cost of measuring every texel.
*/
export function shoreDistances(
  columns: number,
  rows: number,
  width: number,
  depth: number,
  coarse = 4
): Float32Array {
  const coast = traceContours(0, 96)
    .flatMap((ring) =>
      ring.map(
        (point, index) =>
          [point, ring[(index + 1) % ring.length] as Point] as const
      )
    )
    .filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 0);
  const bucket = (x: number, z: number) =>
    `${Math.floor(x / SHORE_REACH)},${Math.floor(z / SHORE_REACH)}`;
  const buckets = new Map<string, (typeof coast)[number][]>();
  for (const segment of coast) {
    const key = bucket(...segment[0]);
    buckets.set(key, [...(buckets.get(key) ?? []), segment]);
  }
  const gridColumns = Math.ceil(columns / coarse) + 1;
  const gridRows = Math.ceil(rows / coarse) + 1;
  const grid = new Float32Array(gridColumns * gridRows);
  const xAt = (column: number) => ((column + 0.5) / columns - 0.5) * width;
  const zAt = (row: number) => ((row + 0.5) / rows - 0.5) * depth;
  for (let j = 0; j < gridRows; j++) {
    for (let i = 0; i < gridColumns; i++) {
      const x = xAt(i * coarse);
      const z = zAt(j * coarse);
      let nearest = SHORE_REACH;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const near = buckets.get(
            bucket(x + di * SHORE_REACH, z + dj * SHORE_REACH)
          );
          for (const [a, b] of near ?? []) {
            nearest = Math.min(nearest, segmentDistance(x, z, a, b));
          }
        }
      }
      grid[j * gridColumns + i] = heightAt(x, z) > 0 ? -nearest : nearest;
    }
  }
  const at = (i: number, j: number) => grid[j * gridColumns + i] as number;
  const distances = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    const j = Math.floor(row / coarse);
    const v = (row % coarse) / coarse;
    for (let column = 0; column < columns; column++) {
      const i = Math.floor(column / coarse);
      const u = (column % coarse) / coarse;
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
      const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
      distances[row * columns + column] = top + (bottom - top) * v;
    }
  }
  return distances;
}

export type Vec3 = readonly [number, number, number];

/**
Where a sun in the direction `light` shines back off the water (y = 0) to an
eye at `eye`, as an [x, z] point. Null when the eye is under the water or the
sun is below the horizon.
*/
export function glintPoint(eye: Vec3, light: Vec3): Point | null {
  if (eye[1] <= 0 || light[1] <= 0) return null;
  const s = eye[1] / light[1];
  return [eye[0] + s * light[0], eye[2] + s * light[2]];
}

/** The unit direction of a sun whose glint, seen from `eye`, lands on `glint`. */
export function sunFor(eye: Vec3, [x, z]: Point): Vec3 {
  const direction = [x - eye[0], eye[1], z - eye[2]] as const;
  const length = Math.hypot(...direction);
  return [direction[0] / length, direction[1] / length, direction[2] / length];
}

/** Palms grow from just above the waterline to the lower slopes. */
export const PALM_HEIGHTS = [0.015, 0.26] as const;
const PALM_REACH = 0.24;
const PALM_GAP = 0.055;
const LANDMARK_GAP = 0.085;
const STEP = 0.015;

/** Jacarandas grow on the gentle middle slopes, above the palms and below the rock. */
export const BLOOM_HEIGHTS = [0.2, 0.5] as const;

/**
Up to `count` spots for trees near the given points: on land between
`heights` (low land for palms by default), clear of every landmark, of the
spots in `avoid` and of each other, nearest first. The same every time.
*/
export function palmSpots(
  near: readonly Point[],
  count: number,
  {
    heights = PALM_HEIGHTS,
    avoid = [],
  }: { heights?: readonly [number, number]; avoid?: readonly Point[] } = {}
): Point[] {
  const reach = (x: number, y: number) =>
    Math.min(...near.map(([nx, ny]) => Math.hypot(x - nx, y - ny)));
  const candidates: { spot: Point; distance: number }[] = [];
  for (let x = -1; x <= 1; x += STEP) {
    for (let y = -0.7; y <= 0.7; y += STEP) {
      const distance = reach(x, y);
      if (distance > PALM_REACH) continue;
      const height = heightAt(x, y);
      if (height < heights[0] || height > heights[1]) continue;
      const clear =
        LANDMARKS.every(
          (landmark) =>
            Math.hypot(x - landmark.x, y - landmark.y) > LANDMARK_GAP
        ) && avoid.every(([ax, ay]) => Math.hypot(x - ax, y - ay) > PALM_GAP);
      if (clear) candidates.push({ spot: [x, y], distance });
    }
  }
  candidates.sort((a, b) => a.distance - b.distance);
  const spots: Point[] = [];
  for (const { spot } of candidates) {
    if (spots.length === count) break;
    const apart = spots.every(
      ([sx, sy]) => Math.hypot(spot[0] - sx, spot[1] - sy) > PALM_GAP
    );
    if (apart) spots.push(spot);
  }
  return spots;
}
