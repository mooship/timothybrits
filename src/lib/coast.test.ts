import { describe, expect, it } from "vitest";
import {
  FIELD_HEIGHTS,
  glintPoint,
  LAP,
  PAN_HEIGHTS,
  SHORE_BANDS,
  SHORE_REACH,
  scatterSpots,
  shoreDistances,
  sunFor,
  TERRAIN_LAYERS,
  TREE_HEIGHTS,
  TUFT_HEIGHTS,
} from "./coast";
import type { Point } from "./geometry";
import { LANDMARKS } from "./landmarks";
import { heightAt, LEVELS } from "./terrain";

describe("TERRAIN_LAYERS", () => {
  it("names one colour for each contour layer, from the coast up", () => {
    expect(TERRAIN_LAYERS).toHaveLength(LEVELS.length);
    expect(TERRAIN_LAYERS[0]).toBe("--terrain-1");
    expect(TERRAIN_LAYERS.at(-1)).toBe("--terrain-6");
  });
});

describe("shoreDistances", () => {
  const width = 2.08;
  const depth = 1.48;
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
