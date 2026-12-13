import { describe, expect, it } from "vitest";
import {
  contourPaths,
  MAP_HEIGHT,
  MAP_WIDTH,
  MINOR_LEVELS,
  ringPath,
  saddlePairs,
  toMap,
  traceContours,
} from "./contours";
import { DEPTHS, heightAt, ISLAND_DEPTH, LEVELS } from "./terrain";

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
