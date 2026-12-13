import { traceContours } from "./contours";
import type { Point } from "./geometry";
import { heightAt } from "./terrain";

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

/** The squared distance of a point out of reach of the coast, as the chart stores it. */
const UNREACHED = Math.fround(SHORE_REACH ** 2);

/** The squared distance from a point to the segment from a to b. */
function segmentDistanceSquared(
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
  const ex = x - ax - t * dx;
  const ey = y - ay - t * dy;
  return ex * ex + ey * ey;
}

/**
The distance to the coast under each texel of a `columns` by `rows` chart
covering a `width` by `depth` sea centred on the island, negative on land and
capped at `SHORE_REACH`, so the bands drawn from it ring every coast at an even
distance. Distances are measured on a grid `coarse` times coarser and blended
between samples, for a fraction of the cost of measuring every texel.

Each coast segment writes its distance to just the grid points within reach of
it, so a point is never compared with the far side of the island, and only the
points near the coast need their height read to tell land from sea: a point
out of reach of the coast is on the same side as the one before it in its row.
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
  const gridColumns = Math.ceil(columns / coarse) + 1;
  const gridRows = Math.ceil(rows / coarse) + 1;
  const grid = new Float32Array(gridColumns * gridRows).fill(UNREACHED);
  const xAt = (column: number) => ((column + 0.5) / columns - 0.5) * width;
  const zAt = (row: number) => ((row + 0.5) / rows - 0.5) * depth;
  const columnOf = (x: number) => ((x / width + 0.5) * columns - 0.5) / coarse;
  const rowOf = (z: number) => ((z / depth + 0.5) * rows - 0.5) / coarse;
  for (const [a, b] of coast) {
    const first = Math.max(
      0,
      Math.floor(columnOf(Math.min(a[0], b[0]) - SHORE_REACH))
    );
    const last = Math.min(
      gridColumns - 1,
      Math.ceil(columnOf(Math.max(a[0], b[0]) + SHORE_REACH))
    );
    const top = Math.max(
      0,
      Math.floor(rowOf(Math.min(a[1], b[1]) - SHORE_REACH))
    );
    const bottom = Math.min(
      gridRows - 1,
      Math.ceil(rowOf(Math.max(a[1], b[1]) + SHORE_REACH))
    );
    for (let j = top; j <= bottom; j++) {
      const z = zAt(j * coarse);
      for (let i = first; i <= last; i++) {
        const near = segmentDistanceSquared(xAt(i * coarse), z, a, b);
        if (near < (grid[j * gridColumns + i] as number))
          grid[j * gridColumns + i] = near;
      }
    }
  }
  for (let j = 0; j < gridRows; j++) {
    const z = zAt(j * coarse);
    let land = false;
    for (let i = 0; i < gridColumns; i++) {
      const squared = grid[j * gridColumns + i] as number;
      const nearest = Math.sqrt(squared);
      if (squared < UNREACHED || i === 0)
        land = heightAt(xAt(i * coarse), z) > 0;
      grid[j * gridColumns + i] = land ? -nearest : nearest;
    }
  }
  const distances = new Float32Array(columns * rows);
  // Blend a row at a time: the grid's two rows are mixed once for the whole line, then each cell is spread across its texels.
  const line = new Float32Array(gridColumns);
  for (let row = 0; row < rows; row++) {
    const above = Math.floor(row / coarse) * gridColumns;
    const v = (row % coarse) / coarse;
    for (let i = 0; i < gridColumns; i++) {
      const high = grid[above + i] as number;
      line[i] = high + ((grid[above + gridColumns + i] as number) - high) * v;
    }
    let texel = row * columns;
    const end = texel + columns;
    for (let i = 0; texel < end; i++) {
      const left = line[i] as number;
      const step = ((line[i + 1] as number) - left) / coarse;
      for (let u = 0; u < coarse && texel < end; u++) {
        distances[texel++] = left + step * u;
      }
    }
  }
  return distances;
}
