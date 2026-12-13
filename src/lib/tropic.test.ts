import { describe, expect, it } from "vitest";
import { heightAt, LANDMARKS, LEVELS, type Point } from "./island";
import {
  BLOOM_HEIGHTS,
  chartBands,
  glintPoint,
  PALM_HEIGHTS,
  palmSpots,
  SHORE_BANDS,
  shoreBand,
  sunFor,
  TROPIC_LAYERS,
} from "./tropic";

describe("TROPIC_LAYERS", () => {
  it("names one colour for each contour layer, from the beach up", () => {
    expect(TROPIC_LAYERS).toHaveLength(LEVELS.length);
    expect(TROPIC_LAYERS[0]).toBe("--tropic-sand");
    expect(TROPIC_LAYERS.at(-1)).toBe("--tropic-peak");
  });
});

describe("shoreBand", () => {
  it("is foam on land and in a thin line along the shore", () => {
    expect(shoreBand(-0.2)).toBe(0);
    expect(shoreBand(0)).toBe(0);
    expect(shoreBand(SHORE_BANDS[0] / 2)).toBe(0);
  });

  it("steps out to open water at each band's edge", () => {
    expect(shoreBand(SHORE_BANDS[0])).toBe(1);
    expect(shoreBand(SHORE_BANDS[1])).toBe(2);
    expect(shoreBand(SHORE_BANDS[2])).toBe(3);
    expect(shoreBand(1)).toBe(3);
  });
});

describe("chartBands", () => {
  const width = 2.08;
  const depth = 1.48;
  const columns = 640;
  const rows = 456;
  const bands = chartBands(columns, rows, width, depth);
  const texel = (x: number, z: number) =>
    bands[
      Math.floor((z / depth + 0.5) * rows) * columns +
        Math.floor((x / width + 0.5) * columns)
    ];

  it("gives one band for every texel", () => {
    expect(bands).toHaveLength(columns * rows);
    for (const band of bands) expect([0, 1, 2, 3]).toContain(band);
  });

  it("keeps the land under the island as foam", () => {
    let land = 0;
    let foam = 0;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = ((column + 0.5) / columns - 0.5) * width;
        const z = ((row + 0.5) / rows - 0.5) * depth;
        if (heightAt(x, z) <= 0.01) continue;
        land++;
        if (bands[row * columns + column] === 0) foam++;
      }
    }
    expect(foam / land).toBeGreaterThan(0.99);
  });

  it("steps out from the shore to open water at the corners", () => {
    expect(bands[0]).toBe(3);
    expect(bands.at(-1)).toBe(3);
    const bandsWest = [-0.2, -0.86, -0.9, -0.95, -1].map((x) => texel(x, 0.1));
    expect(bandsWest[0]).toBe(0);
    expect(bandsWest.at(-1)).toBe(3);
    for (let i = 1; i < bandsWest.length; i++) {
      expect(bandsWest[i]).toBeGreaterThanOrEqual(bandsWest[i - 1] as number);
    }
  });
});

describe("glintPoint", () => {
  it("puts an overhead sun straight under an eye above it", () => {
    expect(glintPoint([0.3, 2, -0.4], [0, 1, 0])).toEqual([0.3, -0.4]);
  });

  it("puts a sun behind the scene between it and the eye", () => {
    const [x, z] = glintPoint([0, 1, 1], [0, 1, -1]) as Point;
    expect(x).toBeCloseTo(0, 10);
    expect(z).toBeCloseTo(0, 10);
  });

  it("has no glint with the eye under water or the sun below the horizon", () => {
    expect(glintPoint([0, -1, 0], [0, 1, 0])).toBeNull();
    expect(glintPoint([0, 1, 0], [0, -1, 0])).toBeNull();
  });
});

describe("sunFor", () => {
  it("points the sun so its glint lands where asked", () => {
    const eye = [0.2, 1.55, 2.05] as const;
    const [x, z] = glintPoint(eye, sunFor(eye, [0.7, -0.5])) as Point;
    expect(x).toBeCloseTo(0.7, 10);
    expect(z).toBeCloseTo(-0.5, 10);
  });

  it("returns a unit vector", () => {
    const [x, y, z] = sunFor([0, 1, 1], [0.5, 0]);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 10);
  });
});

describe("palmSpots", () => {
  const harbour = LANDMARKS.find((l) => l.id === "harbour");
  if (!harbour) throw new Error("The map has no harbour");
  const near: Point[] = [[harbour.x, harbour.y]];
  const spots = palmSpots(near, 5);

  it("finds the number of palms asked for, and the same ones every time", () => {
    expect(spots).toHaveLength(5);
    expect(palmSpots(near, 5)).toEqual(spots);
  });

  it("plants them on low land near the places asked for", () => {
    for (const [x, y] of spots) {
      const height = heightAt(x, y);
      expect(height).toBeGreaterThanOrEqual(PALM_HEIGHTS[0]);
      expect(height).toBeLessThanOrEqual(PALM_HEIGHTS[1]);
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

  it("finds none in open water", () => {
    expect(palmSpots([[0.95, 0.65]], 3)).toEqual([]);
  });

  it("grows trees in another band of height when asked", () => {
    const camp = LANDMARKS.find((l) => l.id === "camp");
    if (!camp) throw new Error("The map has no camp");
    const blooms = palmSpots([[camp.x, camp.y]], 3, { heights: BLOOM_HEIGHTS });
    expect(blooms).toHaveLength(3);
    for (const [x, y] of blooms) {
      const height = heightAt(x, y);
      expect(height).toBeGreaterThanOrEqual(BLOOM_HEIGHTS[0]);
      expect(height).toBeLessThanOrEqual(BLOOM_HEIGHTS[1]);
    }
  });

  it("keeps clear of the spots it is told to avoid", () => {
    const others = palmSpots(near, 5, { avoid: spots });
    for (const [x, y] of others) {
      for (const [ax, ay] of spots) {
        expect(Math.hypot(x - ax, y - ay)).toBeGreaterThan(0.05);
      }
    }
  });
});
