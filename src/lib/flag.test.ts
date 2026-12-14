import { describe, expect, it } from "vitest";
import { FLAG_RATIO, flagLayers, type Point } from "./flag";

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
