import { type Bounds, type TileId, toWorld } from "./tiles";

/** A point in a vector tile's own grid, from 0 to its extent. */
export interface GridPoint {
  x: number;
  y: number;
}

/** An SVG drawing area over `bounds`, with a projection into it. */
export interface Frame {
  width: number;
  height: number;
  /** Places Web Mercator world coordinates in the drawing. */
  place(world: readonly [number, number]): [number, number];
}

/**
Frames `bounds` in an SVG `width` units wide, keeping Web Mercator's
proportions so the map is not stretched.
*/
export function frame(bounds: Bounds, width: number): Frame {
  const [west, south, east, north] = bounds;
  const [left, top] = toWorld(west, north);
  const [right, bottom] = toWorld(east, south);
  const scale = width / (right - left);
  return {
    width,
    height: Math.round((bottom - top) * scale),
    place: ([x, y]) => [(x - left) * scale, (y - top) * scale],
  };
}

/** Converts a point in a tile's grid to world coordinates. */
export function gridToWorld(
  tile: TileId,
  extent: number,
  point: GridPoint
): [number, number] {
  const size = 2 ** tile.z;
  return [
    (tile.x + point.x / extent) / size,
    (tile.y + point.y / extent) / size,
  ];
}

/** Numbers in path data, with the space dropped before a minus sign. */
function numbers(values: readonly number[]): string {
  return values.reduce<string>(
    (text, value, index) =>
      index === 0 || value < 0 ? `${text}${value}` : `${text} ${value}`,
    ""
  );
}

/** The steps from each point to the next, for a relative `l` command. */
function steps(points: readonly [number, number][]): string {
  return numbers(
    points.slice(1).flatMap(([x, y], index) => {
      const [px, py] = points[index] as [number, number];
      return [x - px, y - py];
    })
  );
}

/** How a set of lines is written as path data. */
export interface PathOptions {
  /** Close each ring with `Z`, for polygons. */
  closed?: boolean;
  /** Skip points closer than this to the last point kept, in drawing units. */
  minStep?: number;
}

/**
Writes lines as SVG path data, one subpath each, rounded to whole units and
written as relative steps, which keeps an inline drawing small.
A point closer than `minStep` to the last one kept is skipped, though each
line keeps its last point, and a line that shrinks to one point is dropped.
*/
export function pathData(
  lines: readonly (readonly [number, number])[][],
  { closed = false, minStep = 0 }: PathOptions = {}
): string {
  const parts: string[] = [];
  for (const line of lines) {
    const kept: [number, number][] = [];
    line.forEach(([x, y], index) => {
      const point: [number, number] = [Math.round(x), Math.round(y)];
      const last = kept.at(-1);
      const isEnd = index === line.length - 1;
      if (last) {
        const distance = Math.hypot(point[0] - last[0], point[1] - last[1]);
        if (distance === 0 || (distance < minStep && !isEnd)) return;
      }
      kept.push(point);
    });
    if (kept.length < 2) continue;
    parts.push(`M${kept[0]?.join(" ")}l${steps(kept)}${closed ? "Z" : ""}`);
  }
  return parts.join("");
}

/** The ground distance across `bounds` along its middle latitude, in km. */
export function kilometresAcross(bounds: Bounds): number {
  const [west, south, east, north] = bounds;
  const middle = ((south + north) / 2) * (Math.PI / 180);
  return (east - west) * 111.32 * Math.cos(middle);
}

/**
Writes points as dots: a zero-length step each, which a path with round line
caps draws as a circle as wide as its stroke.
*/
export function dotPath(
  points: readonly (readonly [number, number])[]
): string {
  return points.map(([x, y]) => `M${x} ${y}h0`).join("");
}
