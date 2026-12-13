import { describe, expect, it } from "vitest";
import type { Point } from "./geometry";
import { LANDMARKS } from "./landmarks";
import {
  FIELD_HEIGHTS,
  GROWS_NEAR,
  PAN_HEIGHTS,
  scatterSpots,
  TREE_HEIGHTS,
  TUFT_HEIGHTS,
} from "./scatter";
import { heightAt } from "./terrain";

describe("scatterSpots", () => {
  const harbour = LANDMARKS.find((l) => l.id === "harbour");
  if (!harbour) throw new Error("The map has no harbour");
  const near: Point[] = [[harbour.x, harbour.y]];
  const spots = scatterSpots(near, 5);

  it("finds the number of trees asked for, and the same ones every time", () => {
    expect(spots).toHaveLength(5);
    expect(scatterSpots(near, 5)).toEqual(spots);
  });

  it("plants them on low land near the places asked for", () => {
    for (const [x, y] of spots) {
      const height = heightAt(x, y);
      expect(height).toBeGreaterThanOrEqual(TREE_HEIGHTS[0]);
      expect(height).toBeLessThanOrEqual(TREE_HEIGHTS[1]);
      expect(Math.hypot(x - harbour.x, y - harbour.y)).toBeLessThan(0.25);
    }
  });

  it("keeps them apart and off every landmark", () => {
    spots.forEach(([x, y], i) => {
      for (const landmark of LANDMARKS) {
        expect(Math.hypot(x - landmark.x, y - landmark.y)).toBeGreaterThan(
          0.08
        );
      }
      for (const [ox, oy] of spots.slice(i + 1)) {
        expect(Math.hypot(x - ox, y - oy)).toBeGreaterThan(0.05);
      }
    });
  });

  it("can spread spots across all the ground instead of round the places first", () => {
    const wide = scatterSpots(
      LANDMARKS.map(({ x, y }): Point => [x, y]),
      12,
      { order: "scattered" }
    );
    expect(wide).toHaveLength(12);
    expect(
      scatterSpots(
        LANDMARKS.map(({ x, y }): Point => [x, y]),
        12,
        { order: "scattered" }
      )
    ).toEqual(wide);
    const nearest = scatterSpots(
      LANDMARKS.map(({ x, y }): Point => [x, y]),
      12
    );
    const reach = (found: Point[]) =>
      Math.max(
        ...found.map(([x, y]) =>
          Math.min(...LANDMARKS.map((l) => Math.hypot(x - l.x, y - l.y)))
        )
      );
    expect(reach(wide)).toBeGreaterThan(reach(nearest));
  });

  it("finds none in open water", () => {
    expect(scatterSpots([[0.95, 0.65]], 3)).toEqual([]);
  });

  it("grows trees in another band of height when asked", () => {
    const camp = LANDMARKS.find((l) => l.id === "camp");
    if (!camp) throw new Error("The map has no camp");
    const accents = scatterSpots([[camp.x, camp.y]], 3, {
      heights: TUFT_HEIGHTS,
    });
    expect(accents).toHaveLength(3);
    for (const [x, y] of accents) {
      const height = heightAt(x, y);
      expect(height).toBeGreaterThanOrEqual(TUFT_HEIGHTS[0]);
      expect(height).toBeLessThanOrEqual(TUFT_HEIGHTS[1]);
    }
  });

  it("packs spots closer together when given a smaller gap", () => {
    const wide = scatterSpots(near, 40);
    const tight = scatterSpots(near, 40, { gap: 0.025 });
    expect(tight.length).toBeGreaterThan(wide.length);
    tight.forEach(([x, y], i) => {
      for (const [ox, oy] of tight.slice(i + 1)) {
        expect(Math.hypot(x - ox, y - oy)).toBeGreaterThan(0.025);
      }
    });
  });

  it("keeps clear of the spots it is told to avoid", () => {
    const others = scatterSpots(near, 5, { avoid: spots });
    for (const [x, y] of others) {
      for (const [ax, ay] of spots) {
        expect(Math.hypot(x - ax, y - ay)).toBeGreaterThan(0.05);
      }
    }
  });
});

describe("height bands for what lies on the ground", () => {
  const bands = { TREE_HEIGHTS, TUFT_HEIGHTS, PAN_HEIGHTS, FIELD_HEIGHTS };
  const harbour = LANDMARKS.find((l) => l.id === "harbour");
  if (!harbour) throw new Error("The map has no harbour");

  it("run from low to high and stay above the waterline", () => {
    for (const [name, [low, high]] of Object.entries(bands)) {
      expect(low, name).toBeGreaterThan(0);
      expect(high, name).toBeGreaterThan(low);
    }
  });

  it("find room for pans and fields on the land they are meant for", () => {
    const near: Point[] = [[harbour.x, harbour.y]];
    for (const heights of [PAN_HEIGHTS, FIELD_HEIGHTS]) {
      const spots = scatterSpots(near, 3, { heights });
      expect(spots.length).toBeGreaterThan(0);
      for (const [x, y] of spots) {
        expect(heightAt(x, y)).toBeGreaterThanOrEqual(heights[0]);
        expect(heightAt(x, y)).toBeLessThanOrEqual(heights[1]);
      }
    }
  });
});

describe("GROWS_NEAR", () => {
  it("names only landmarks that exist, so renaming one cannot silently thin the scene", () => {
    const ids = new Set<string>(LANDMARKS.map(({ id }) => id));
    for (const [kind, near] of Object.entries(GROWS_NEAR)) {
      expect(near.length, kind).toBeGreaterThan(0);
      for (const id of near) expect(ids.has(id), `${kind}: ${id}`).toBe(true);
    }
  });
});
