import { describe, expect, it } from "vitest";
import { LANDMARKS } from "./landmarks";
import {
  BOARD,
  CRATER,
  craterLip,
  heightAt,
  ISLAND_DEPTH,
  ISLAND_WIDTH,
  LEVELS,
  onBoard,
  PAD_RADII,
  SUMMIT,
  terraceAt,
  terraceFloor,
  terraceTop,
  valueNoise,
} from "./terrain";

/** How far a point is from the crater's rim: negative inside the bowl. */
function rimDistance([x, y]: readonly [number, number]): number {
  return Math.hypot(x - SUMMIT[0], y - SUMMIT[1]) - CRATER.radius;
}

/** The average height on a circle round the summit, which smooths out hills and noise. */
function ringAverage(radius: number): number {
  const steps = 72;
  let total = 0;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    total += heightAt(
      SUMMIT[0] + radius * Math.cos(angle),
      SUMMIT[1] + radius * Math.sin(angle)
    );
  }
  return total / steps;
}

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
    expect(heightAt(...SUMMIT)).toBeGreaterThan(0.3);
  });

  it("keeps the crater's rim the highest ground, even where a landmark pad reaches it", () => {
    let highest = -Infinity;
    let at = SUMMIT;
    for (let x = -1; x <= 1; x += 0.01) {
      for (let y = -ISLAND_DEPTH; y <= ISLAND_DEPTH; y += 0.01) {
        const h = heightAt(x, y);
        if (h > highest) {
          highest = h;
          at = [x, y];
        }
      }
    }
    expect(Math.abs(rimDistance(at))).toBeLessThan(0.02);
    expect(highest).toBeGreaterThan(LEVELS.at(-1) as number);
    for (const { id, x, y } of LANDMARKS) {
      expect(highest, id).toBeGreaterThan(heightAt(x, y));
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

describe("the terraces", () => {
  it("start at the coast and never get thicker towards the summit, so the upper slope is the smoothest", () => {
    expect(LEVELS[0]).toBe(0);
    const gaps = LEVELS.slice(1).map((level, i) => level - LEVELS[i]);
    gaps.forEach((gap, i) => {
      expect(gap).toBeGreaterThan(0);
      if (i > 0)
        expect(gap).toBeLessThanOrEqual((gaps[i - 1] as number) + 1e-9);
    });
    expect(gaps.at(-1)).toBeLessThan(gaps[0] as number);
  });

  it("know where each one starts and ends, the top one ending below the rim", () => {
    expect(terraceFloor(1)).toBe(0);
    expect(terraceTop(0)).toBe(0);
    LEVELS.forEach((level, i) => {
      expect(terraceFloor(i + 1)).toBe(level);
      expect(terraceTop(i)).toBe(level);
    });
    expect(terraceTop(LEVELS.length)).toBeGreaterThan(LEVELS.at(-1) as number);
    expect(terraceTop(LEVELS.length)).toBeLessThan(ringAverage(CRATER.radius));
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

describe("the volcano", () => {
  it("is a cone: the ground falls away evenly in every direction from the rim to the shore", () => {
    let last = Infinity;
    for (let r = CRATER.radius; r <= 0.5; r += 0.05) {
      const here = ringAverage(r);
      expect(here, `radius ${r}`).toBeLessThan(last);
      last = here;
    }
  });

  it("is steeper in its upper third than on its skirt", () => {
    const upper = (ringAverage(CRATER.radius) - ringAverage(0.3)) / 0.15;
    const skirt = (ringAverage(0.3) - ringAverage(0.45)) / 0.15;
    expect(upper).toBeGreaterThan(skirt * 1.2);
  });

  it("has a bowl at the top: a flat floor well below a ring of rim", () => {
    const floor = heightAt(...SUMMIT);
    for (const angle of [0, 1.3, 2.6, 3.9, 5.2]) {
      const rim = heightAt(
        SUMMIT[0] + CRATER.radius * Math.cos(angle),
        SUMMIT[1] + CRATER.radius * Math.sin(angle)
      );
      expect(rim - floor, `angle ${angle}`).toBeGreaterThan(0.12);
      const edge = heightAt(
        SUMMIT[0] + CRATER.floorRadius * 0.9 * Math.cos(angle),
        SUMMIT[1] + CRATER.floorRadius * 0.9 * Math.sin(angle)
      );
      expect(terraceAt(edge), `floor at ${angle}`).toBe(terraceAt(floor));
    }
  });

  it("starts its rim, the top terrace, between the floor and the crest", () => {
    const lip = craterLip();
    expect(lip).toBeGreaterThan(CRATER.floorRadius);
    expect(lip).toBeLessThan(CRATER.radius);
    expect(ringAverage(lip - 0.01)).toBeLessThan(LEVELS.at(-1) as number);
    expect(ringAverage(lip + 0.01)).toBeGreaterThan(LEVELS.at(-1) as number);
  });

  it("has no other hollow: every pit on the island is the crater", () => {
    const step = 0.02;
    const columns = Math.round(ISLAND_WIDTH / step) + 1;
    const rows = Math.round((2 * ISLAND_DEPTH) / step) + 1;
    const x = (i: number) => -ISLAND_WIDTH / 2 + i * step;
    const y = (j: number) => -ISLAND_DEPTH + j * step;
    const terraces = Array.from({ length: rows }, (_, j) =>
      Array.from({ length: columns }, (_, i) => terraceAt(heightAt(x(i), y(j))))
    );
    for (let level = 2; level <= LEVELS.length; level++) {
      const seen = new Set<number>();
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < columns; i++) {
          if (seen.has(j * columns + i)) continue;
          if ((terraces[j]?.[i] as number) >= level) continue;
          const found = [j * columns + i];
          seen.add(found[0] as number);
          let touchesEdge = false;
          for (let k = 0; k < found.length; k++) {
            const cell = found[k] as number;
            const cj = Math.floor(cell / columns);
            const ci = cell % columns;
            for (const [dj, di] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ] as const) {
              const nj = cj + dj;
              const ni = ci + di;
              if (nj < 0 || nj >= rows || ni < 0 || ni >= columns) {
                touchesEdge = true;
                continue;
              }
              const next = nj * columns + ni;
              if (seen.has(next) || (terraces[nj]?.[ni] as number) >= level)
                continue;
              seen.add(next);
              found.push(next);
            }
          }
          if (touchesEdge || found.length < 4) continue;
          const [mx, my] = [0, 0].map((_, axis) => {
            const sum = found.reduce(
              (total, cell) =>
                total +
                (axis === 0
                  ? x(cell % columns)
                  : y(Math.floor(cell / columns))),
              0
            );
            return sum / found.length;
          }) as [number, number];
          expect(
            Math.hypot(mx - SUMMIT[0], my - SUMMIT[1]),
            `a hollow ${found.length} cells wide at ${mx.toFixed(2)}, ${my.toFixed(2)} on terrace ${level}`
          ).toBeLessThan(CRATER.radius);
        }
      }
    }
  });

  it("leaves the crater clear of every landmark and its pad", () => {
    for (const { id, x, y } of LANDMARKS) {
      expect(Math.hypot(x - SUMMIT[0], y - SUMMIT[1]), id).toBeGreaterThan(
        CRATER.radius + PAD_RADII[1]
      );
    }
  });
});
