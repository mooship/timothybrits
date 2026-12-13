import { describe, expect, it } from "vitest";
import { LANDMARKS } from "./landmarks";
import {
  BOARD,
  heightAt,
  ISLAND_DEPTH,
  ISLAND_WIDTH,
  LEVELS,
  onBoard,
  PAD_RADII,
  SUMMIT,
  terraceAt,
  valueNoise,
} from "./terrain";

describe("height field", () => {
  it("gives the same noise every time, between 0 and 1", () => {
    const samples = [
      [0.3, 0.7],
      [12.5, -4.25],
      [-3, 9.99],
    ];
    for (const [x, y] of samples) {
      const n = valueNoise(x, y);
      expect(n).toBe(valueNoise(x, y));
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
    }
  });

  it("is sea at every edge and land in the middle", () => {
    expect(heightAt(-1, 0)).toBeLessThan(0);
    expect(heightAt(1, 0)).toBeLessThan(0);
    expect(heightAt(0, -ISLAND_DEPTH)).toBeLessThan(0);
    expect(heightAt(0, ISLAND_DEPTH)).toBeLessThan(0);
    expect(heightAt(...SUMMIT)).toBeGreaterThan(LEVELS.at(-1) as number);
  });

  it("keeps the summit the highest point, even where a landmark pad reaches it", () => {
    const top = heightAt(...SUMMIT);
    let highest = -Infinity;
    for (let x = -1; x <= 1; x += 0.01) {
      for (let y = -ISLAND_DEPTH; y <= ISLAND_DEPTH; y += 0.01) {
        const h = heightAt(x, y);
        if (Math.hypot(x - SUMMIT[0], y - SUMMIT[1]) > 0.005)
          highest = Math.max(highest, h);
      }
    }
    expect(top).toBeGreaterThan(highest);
    const near = LANDMARKS.filter(
      ({ x, y }) =>
        Math.hypot(x - SUMMIT[0], y - SUMMIT[1]) < PAD_RADII[1] + 0.02
    );
    expect(near.length).toBeGreaterThan(0);
    for (const { id, x, y } of near) {
      expect(top, id).toBeGreaterThan(heightAt(x, y));
    }
  });

  it("puts every landmark on dry land", () => {
    for (const { id, x, y } of LANDMARKS) {
      expect(heightAt(x, y), id).toBeGreaterThan(0.02);
    }
  });
});

describe("the board", () => {
  it("is larger than the island on every side, and all sea at its edge", () => {
    expect(BOARD.width).toBeGreaterThan(ISLAND_WIDTH);
    expect(BOARD.depth).toBeGreaterThan(2 * ISLAND_DEPTH);
    for (const t of [-1, -0.5, 0, 0.5, 1]) {
      expect(heightAt(BOARD.width / 2, t * ISLAND_DEPTH)).toBeLessThan(0);
      expect(heightAt(-BOARD.width / 2, t * ISLAND_DEPTH)).toBeLessThan(0);
      expect(heightAt(t, BOARD.depth / 2)).toBeLessThan(0);
      expect(heightAt(t, -BOARD.depth / 2)).toBeLessThan(0);
    }
  });

  it("holds a point only if it is inside the edge by the inset", () => {
    expect(onBoard([0, 0])).toBe(true);
    expect(onBoard([BOARD.width / 2 - 0.01, 0])).toBe(true);
    expect(onBoard([BOARD.width / 2 - 0.01, 0], 0.02)).toBe(false);
    expect(onBoard([0, -BOARD.depth / 2 + 0.01])).toBe(true);
    expect(onBoard([0, -BOARD.depth / 2 + 0.01], 0.02)).toBe(false);
    expect(onBoard([BOARD.width, 0])).toBe(false);
  });
});

describe("terraceAt", () => {
  it("counts the terraces under a height", () => {
    expect(terraceAt(-0.2)).toBe(0);
    expect(terraceAt(0)).toBe(1);
    expect(terraceAt(0.3)).toBe(3);
    expect(terraceAt(2)).toBe(LEVELS.length);
  });
});

describe("the pad under each landmark", () => {
  it("is flat out to the inner radius, on one terrace", () => {
    for (const { id, x, y } of LANDMARKS) {
      const terrace = terraceAt(heightAt(x, y));
      for (const angle of [0, 1, 2, 3, 4, 5]) {
        const reach = PAD_RADII[0] * 0.95;
        const at = heightAt(
          x + reach * Math.cos(angle),
          y + reach * Math.sin(angle)
        );
        expect(terraceAt(at), id).toBe(terrace);
      }
    }
  });

  it("blends back into the slope with no jump at the outer radius", () => {
    for (const { x, y } of LANDMARKS) {
      const inside = heightAt(x + PAD_RADII[1] - 1e-4, y);
      const outside = heightAt(x + PAD_RADII[1] + 1e-4, y);
      expect(Math.abs(inside - outside)).toBeLessThan(0.002);
    }
  });
});
