import { describe, expect, it } from "vitest";
import { LAP, SHORE_BANDS, SHORE_REACH, shoreDistances } from "./coast";
import { traceContours } from "./contours";
import type { Point } from "./geometry";
import { BOARD, heightAt } from "./terrain";

describe("shoreDistances", () => {
  const { width, depth } = BOARD;
  const columns = 640;
  const rows = 456;
  const distances = shoreDistances(columns, rows, width, depth);
  const texel = (x: number, z: number) =>
    distances[
      Math.floor((z / depth + 0.5) * rows) * columns +
        Math.floor((x / width + 0.5) * columns)
    ] as number;

  it("measures every texel, no further than the reach", () => {
    expect(distances).toHaveLength(columns * rows);
    expect(distances.every((d) => Math.abs(d) <= SHORE_REACH)).toBe(true);
  });

  it("counts the land under the island as inside the coast", () => {
    let land = 0;
    let inside = 0;
    for (let row = 0; row < rows; row += 3) {
      for (let column = 0; column < columns; column += 3) {
        const x = ((column + 0.5) / columns - 0.5) * width;
        const z = ((row + 0.5) / rows - 0.5) * depth;
        if (heightAt(x, z) <= 0.01) continue;
        land++;
        if ((distances[row * columns + column] as number) < SHORE_BANDS[0])
          inside++;
      }
    }
    expect(inside / land).toBeGreaterThan(0.99);
  });

  it("agrees with the distance to the traced coast, measured the slow way", () => {
    const edges = traceContours(0, 96).flatMap((ring) =>
      ring.map((a, i) => [a, ring[(i + 1) % ring.length] as Point] as const)
    );
    const toSegment = (
      x: number,
      z: number,
      [a, b]: (typeof edges)[number]
    ) => {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = dx * dx + dz * dz;
      const t = length
        ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / length))
        : 0;
      return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
    };
    let worst = 0;
    let measured = 0;
    for (let row = 5; row < rows; row += 23) {
      for (let column = 5; column < columns; column += 29) {
        const x = ((column + 0.5) / columns - 0.5) * width;
        const z = ((row + 0.5) / rows - 0.5) * depth;
        const nearest = Math.min(
          SHORE_REACH,
          ...edges.map((edge) => toSegment(x, z, edge))
        );
        const expected = heightAt(x, z) > 0 ? -nearest : nearest;
        worst = Math.max(
          worst,
          Math.abs((distances[row * columns + column] as number) - expected)
        );
        measured++;
      }
    }
    expect(measured).toBeGreaterThan(200);
    expect(worst).toBeLessThan(0.006);
  });

  it("reaches open water at the corners and grows away from the shore", () => {
    expect(distances[0]).toBeCloseTo(SHORE_REACH, 5);
    expect(distances.at(-1)).toBeCloseTo(SHORE_REACH, 5);
    expect(SHORE_REACH).toBeGreaterThan(SHORE_BANDS.at(-1) as number);
    const west = [-0.2, -0.86, -0.9, -0.95, -1].map((x) => texel(x, 0.1));
    expect(west[0]).toBeLessThan(SHORE_BANDS[0]);
    expect(west.at(-1)).toBeGreaterThan(SHORE_BANDS.at(-1) as number);
    for (let i = 1; i < west.length; i++) {
      expect(west[i]).toBeGreaterThanOrEqual(west[i - 1] as number);
    }
  });
});

describe("LAP", () => {
  it("never moves the foam line far enough to lose it", () => {
    expect(LAP.amplitude * 2).toBeLessThan(SHORE_BANDS[0]);
  });

  it("is a slow swell, longer than a band is wide", () => {
    expect(LAP.seconds).toBeGreaterThanOrEqual(5);
    expect(LAP.wavelength).toBeGreaterThan(SHORE_BANDS[1]);
  });
});
