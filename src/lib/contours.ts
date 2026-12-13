import type { Point } from "./geometry";
import {
  craterLip,
  heightAt,
  ISLAND_DEPTH,
  ISLAND_WIDTH,
  LEVELS,
  SUMMIT,
} from "./terrain";

/** Pixels per island unit in the map's viewBox. */
export const MAP_SCALE = 400;
export const MAP_WIDTH = ISLAND_WIDTH * MAP_SCALE;
export const MAP_HEIGHT = 2 * ISLAND_DEPTH * MAP_SCALE;

/** Thin contours between the filled bands. */
export const MINOR_LEVELS = LEVELS.slice(1).map(
  (level, index) => (level + (LEVELS[index] as number)) / 2
);

/** Island units to map pixels. */
export function toMap([x, y]: Point): Point {
  return [(x + ISLAND_WIDTH / 2) * MAP_SCALE, (y + ISLAND_DEPTH) * MAP_SCALE];
}

/**
Which edges to join in a saddle cell, where all four edges cross the level.
Edges are numbered clockwise from the top. The average of the corners decides
whether the high corners connect through the middle.
*/
export function saddlePairs(
  corners: readonly number[]
): [[number, number], [number, number]] {
  const centre = corners.reduce((sum, value) => sum + value, 0) / 4;
  return centre >= 0 === corners[0] >= 0
    ? [
        [0, 1],
        [2, 3],
      ]
    : [
        [3, 0],
        [1, 2],
      ];
}

/**
Traces the closed rings where the height crosses `level`, with marching
squares on a grid of `columns` cells across. Every ring is closed because the
height field drops below sea level at the edges.
*/
export function traceContours(level: number, columns = 80): Point[][] {
  const rows = Math.round(columns * ISLAND_DEPTH);
  const step = ISLAND_WIDTH / columns;
  const x = (i: number) => -ISLAND_WIDTH / 2 + i * step;
  const y = (j: number) => -ISLAND_DEPTH + j * step;
  const values: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: number[] = [];
    for (let i = 0; i <= columns; i++) row.push(heightAt(x(i), y(j)) - level);
    values.push(row);
  }

  const points = new Map<string, Point>();
  const links = new Map<string, string[]>();
  const edgePoint = (
    key: string,
    a: Point,
    b: Point,
    va: number,
    vb: number
  ) => {
    if (!points.has(key)) {
      const t = va / (va - vb);
      points.set(key, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return key;
  };
  const link = (p: string, q: string) => {
    links.set(p, [...(links.get(p) ?? []), q]);
    links.set(q, [...(links.get(q) ?? []), p]);
  };

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const v = [
        values[j][i],
        values[j][i + 1],
        values[j + 1][i + 1],
        values[j + 1][i],
      ];
      const corners: Point[] = [
        [x(i), y(j)],
        [x(i + 1), y(j)],
        [x(i + 1), y(j + 1)],
        [x(i), y(j + 1)],
      ];
      const keys = [
        `h${i},${j}`,
        `v${i + 1},${j}`,
        `h${i},${j + 1}`,
        `v${i},${j}`,
      ];
      const crossings: number[] = [];
      for (let e = 0; e < 4; e++) {
        const a = e;
        const b = (e + 1) % 4;
        if (v[a] >= 0 !== v[b] >= 0) crossings.push(e);
      }
      const pointOn = (e: number) =>
        edgePoint(
          keys[e],
          corners[e],
          corners[(e + 1) % 4],
          v[e],
          v[(e + 1) % 4]
        );
      if (crossings.length === 2) {
        link(pointOn(crossings[0]), pointOn(crossings[1]));
      } else if (crossings.length === 4) {
        for (const [a, b] of saddlePairs(v)) link(pointOn(a), pointOn(b));
      }
    }
  }

  const rings: Point[][] = [];
  const seen = new Set<string>();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const ring: Point[] = [];
    let current: string | undefined = start;
    while (current !== undefined) {
      seen.add(current);
      ring.push(points.get(current) as Point);
      current = (links.get(current) as string[]).find((key) => !seen.has(key));
    }
    rings.push(ring);
  }
  return rings;
}

/**
A smooth closed SVG path through the ring, in whole map pixels: the map is
never drawn much wider than its 800 pixels, so finer coordinates only make the
page heavier. Each point becomes the control of a quadratic curve between the
midpoints on either side of it, which rounds off the grid's corners the way a
hand would.
*/
export function ringPath(ring: readonly Point[]): string {
  const { round } = Math;
  const pixels = ring.map(toMap);
  const mid = (a: Point, b: Point) =>
    `${round((a[0] + b[0]) / 2)} ${round((a[1] + b[1]) / 2)}`;
  const at = (i: number) => pixels[i % pixels.length];
  let d = `M${mid(at(0), at(1))}`;
  for (let i = 1; i <= pixels.length; i++) {
    const [px, py] = at(i);
    d += `Q${round(px)} ${round(py)} ${mid(at(i), at(i + 1))}`;
  }
  return `${d}Z`;
}

/** One path per level, every ring of that level in it. */
export function contourPaths(
  levels: readonly number[] = LEVELS,
  columns = 80
): { level: number; d: string }[] {
  return levels.map((level) => ({
    level,
    d: traceContours(level, columns).map(ringPath).join(""),
  }));
}

/** Whether `point` lies inside `ring`, by counting how often a ray from it crosses the ring's edges. */
function contains(ring: readonly Point[], [px, py]: Point): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as Point;
    const [xj, yj] = ring[j] as Point;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

/**
Groups the rings of one level into filled shapes. A ring inside one other ring
is a hole in it (a pit in a raised band), a ring inside that is a new outline
(a peak in the pit), and so on. The rings never cross, so one point of a ring
says which others hold it.
*/
export function nestRings(
  rings: readonly Point[][]
): { outline: Point[]; holes: Point[][] }[] {
  const holders = rings.map((ring) =>
    rings.filter((other) => other !== ring && contains(other, ring[0] as Point))
  );
  return rings.flatMap((ring, index) => {
    const around = holders[index] as Point[][];
    if (around.length % 2 === 1) return [];
    return [
      {
        outline: ring,
        holes: rings.filter(
          (_, other) =>
            (holders[other] as Point[][]).length === around.length + 1 &&
            (holders[other] as Point[][]).includes(ring)
        ),
      },
    ];
  });
}

/** How many hachure ticks ring the crater, and how far in they reach, as a share of its radius. */
const TICKS = 16;
const TICK_REACH = 0.3;

/**
The crater as a surveyor draws a pit: a ring at the lip with short ticks
pointing down into it. One path, in map pixels, from the same lip the raised
model's rim is built on.
*/
export function craterMark(): string {
  const [cx, cy] = toMap(SUMMIT);
  const radius = craterLip() * MAP_SCALE;
  const at = (reach: number, turn: number) =>
    `${(cx + reach * Math.cos(turn)).toFixed(1)} ${(cy + reach * Math.sin(turn)).toFixed(1)}`;
  const ring = `M${at(radius, 0)}A${radius.toFixed(1)} ${radius.toFixed(1)} 0 1 1 ${at(radius, Math.PI)}A${radius.toFixed(1)} ${radius.toFixed(1)} 0 1 1 ${at(radius, 0)}Z`;
  let ticks = "";
  for (let i = 0; i < TICKS; i++) {
    const turn = ((i + 0.5) / TICKS) * Math.PI * 2;
    ticks += `M${at(radius, turn)}L${at(radius * (1 - TICK_REACH), turn)}`;
  }
  return ring + ticks;
}
