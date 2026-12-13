import { describe, expect, it } from "vitest";
import {
  contourPaths,
  craterMark,
  MAP_HEIGHT,
  MAP_SCALE,
  MAP_WIDTH,
  MINOR_LEVELS,
  nestRings,
  ringPath,
  saddlePairs,
  toMap,
  traceContours,
} from "./contours";
import type { Point } from "./geometry";
import {
  craterLip,
  DEPTHS,
  heightAt,
  ISLAND_DEPTH,
  LEVELS,
  SUMMIT,
} from "./terrain";

describe("contours", () => {
  it("traces closed rings at the coast", () => {
    const rings = traceContours(0, 40);
    expect(rings.length).toBeGreaterThan(0);
    for (const ring of rings) {
      expect(ring.length).toBeGreaterThan(2);
      for (const [x, y] of ring) {
        expect(Math.abs(heightAt(x, y))).toBeLessThan(0.12);
      }
    }
  });

  it("keeps the minor contours between the bands and the depths offshore", () => {
    expect(MINOR_LEVELS).toHaveLength(LEVELS.length - 1);
    MINOR_LEVELS.forEach((level, index) => {
      expect(level).toBeGreaterThan(LEVELS[index]);
      expect(level).toBeLessThan(LEVELS[index + 1]);
    });
    for (const depth of DEPTHS) {
      expect(traceContours(depth, 40).length).toBeGreaterThan(0);
    }
  });

  it("finds nothing above the summit", () => {
    expect(traceContours(5, 20)).toEqual([]);
  });

  it("resolves both saddle cases without dropping a ring", () => {
    for (const level of [0.2, 0.3, 0.4, 0.5]) {
      for (const columns of [24, 31, 47]) {
        expect(traceContours(level, columns).length).toBeGreaterThan(0);
      }
    }
  });

  it("joins a saddle through the middle by the corners' average", () => {
    expect(saddlePairs([1, -1, 1, -1])).toEqual([
      [0, 1],
      [2, 3],
    ]);
    expect(saddlePairs([1, -3, 1, -3])).toEqual([
      [3, 0],
      [1, 2],
    ]);
  });

  it("draws one closed path per level", () => {
    const paths = contourPaths(LEVELS, 30);
    expect(paths.map(({ level }) => level)).toEqual([...LEVELS]);
    for (const { d } of paths) expect(d).toMatch(/^M.*Z$/);
  });

  it("writes a ring in whole map pixels", () => {
    expect(
      ringPath([
        [-0.50013, -0.30021],
        [0.10049, 0.2],
        [0.30001, 0.10024],
      ])
    ).not.toMatch(/\./);
    expect(
      ringPath([
        [-1, -ISLAND_DEPTH],
        [0, 0],
        [1, ISLAND_DEPTH],
      ])
    ).toBe(
      `M200 140Q400 280 600 420Q${MAP_WIDTH} ${MAP_HEIGHT} 400 280Q0 0 200 140Z`
    );
    expect(toMap([0.5, 0])).toEqual([600, 280]);
  });
});

describe("nestRings", () => {
  const square = (cx: number, cy: number, half: number): Point[] => [
    [cx - half, cy - half],
    [cx + half, cy - half],
    [cx + half, cy + half],
    [cx - half, cy + half],
  ];

  it("keeps separate rings apart, each with no holes", () => {
    const a = square(-0.5, 0, 0.1);
    const b = square(0.5, 0, 0.1);
    expect(nestRings([a, b])).toEqual([
      { outline: a, holes: [] },
      { outline: b, holes: [] },
    ]);
  });

  it("makes a ring inside another a hole of it, and one inside that a new outline", () => {
    const outer = square(0, 0, 0.5);
    const pit = square(0, 0, 0.3);
    const peak = square(0, 0, 0.1);
    const apart = square(0.9, 0, 0.05);
    expect(nestRings([pit, apart, outer, peak])).toEqual([
      { outline: apart, holes: [] },
      { outline: outer, holes: [pit] },
      { outline: peak, holes: [] },
    ]);
  });

  it("finds the crater as a hole in the upper terraces and in no other", () => {
    for (const [index, level] of LEVELS.entries()) {
      const shapes = nestRings(traceContours(level, 90));
      const holes = shapes.flatMap(({ holes: inner }) => inner);
      const pits = holes.filter((ring) =>
        ring.every(([x, y]) => Math.hypot(x - SUMMIT[0], y - SUMMIT[1]) < 0.2)
      );
      expect(pits.length > 0, `level ${level}`).toBe(
        heightAt(...SUMMIT) < level
      );
      expect(index).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("craterMark", () => {
  it("draws the lip as a ring round the summit, with a tick at each point pointing in", () => {
    const [cx, cy] = toMap(SUMMIT);
    const radius = craterLip() * MAP_SCALE;
    const d = craterMark();
    expect(d).toMatch(/^M[\d. -]+A[^M]+Z/);
    const ticks = [...d.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g)];
    expect(ticks).toHaveLength(16);
    for (const [, x1, y1, x2, y2] of ticks) {
      const outer = Math.hypot(Number(x1) - cx, Number(y1) - cy);
      const inner = Math.hypot(Number(x2) - cx, Number(y2) - cy);
      expect(outer).toBeCloseTo(radius, 0);
      expect(inner).toBeLessThan(outer);
      expect(inner).toBeGreaterThan(radius * 0.5);
    }
  });
});
