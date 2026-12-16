import { describe, expect, it } from "vitest";
import {
  FLAG_RATIO,
  flagLayers,
  HOIST_DELAY,
  HOIST_SECONDS,
  hoisted,
  type Point,
} from "./flag";

const EPS = 1e-9;
const area = (points: readonly Point[]) =>
  Math.abs(
    points.reduce((sum, [x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length] as Point;
      return sum + (x * ny - nx * y);
    }, 0)
  ) / 2;

describe("flagLayers", () => {
  const layers = flagLayers();

  it("paints from the field up to the hoist triangle", () => {
    expect(layers.map(({ role }) => role)).toEqual([
      "top",
      "bottom",
      "fringe",
      "band",
      "edge",
      "hoist",
    ]);
  });

  it("keeps every point on the cloth, three units wide to two high", () => {
    for (const { polygons } of layers) {
      for (const [x, y] of polygons.flat()) {
        expect(x).toBeGreaterThanOrEqual(-EPS);
        expect(x).toBeLessThanOrEqual(FLAG_RATIO + EPS);
        expect(Math.abs(y)).toBeLessThanOrEqual(0.5 + EPS);
      }
    }
  });

  it("splits the field into two equal halves", () => {
    const [top, bottom] = layers.map(({ polygons }) => polygons.map(area));
    expect(top).toEqual([expect.closeTo(FLAG_RATIO / 2)]);
    expect(bottom).toEqual([expect.closeTo(FLAG_RATIO / 2)]);
  });

  it("narrows each layer inside the one under it", () => {
    const [, , fringe, band, edge, hoist] = layers.map(({ polygons }) =>
      polygons.reduce((sum, polygon) => sum + area(polygon), 0)
    ) as number[];
    expect(fringe).toBeGreaterThan(band as number);
    expect(edge).toBeGreaterThan(hoist as number);
    expect(hoist).toBeGreaterThan(0);
  });

  it("puts the hoist triangle against the pole", () => {
    const [hoist] = layers.at(-1)?.polygons ?? [];
    expect(hoist?.filter(([x]) => x === 0)).toHaveLength(2);
  });
});

describe("hoisted", () => {
  it("waits at the foot of the pole while the island rises", () => {
    expect(hoisted(0)).toBe(0);
    expect(hoisted(HOIST_DELAY)).toBe(0);
  });

  it("climbs, slowing near the top, and reaches it when the hoist ends", () => {
    const a = hoisted(HOIST_DELAY + HOIST_SECONDS * 0.25);
    const b = hoisted(HOIST_DELAY + HOIST_SECONDS * 0.75);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(b).toBeLessThan(1);
    expect(hoisted(HOIST_DELAY + HOIST_SECONDS)).toBe(1);
  });

  it("stays at the top afterwards, and with motion reduced", () => {
    expect(hoisted(60)).toBe(1);
    expect(hoisted(120)).toBe(1);
  });

  it("is done within five seconds", () => {
    expect(HOIST_DELAY + HOIST_SECONDS).toBeLessThanOrEqual(5);
  });
});
