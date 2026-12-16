import { describe, expect, it } from "vitest";
import {
  BASEMAP_BOUNDS,
  padBounds,
  parseTilePath,
  TILE_TEMPLATE,
  tileFile,
  tilesIn,
  toWorld,
} from "./tiles";

describe("padBounds", () => {
  it("widens every side by the margin", () => {
    expect(padBounds([1, 2, 3, 4], 0.5)).toEqual([0.5, 1.5, 3.5, 4.5]);
  });
});

describe("toWorld", () => {
  it("puts null island in the middle of the world", () => {
    expect(toWorld(0, 0)).toEqual([0.5, 0.5]);
  });

  it("puts the southern hemisphere below the middle", () => {
    const [x, y] = toWorld(28.2, -25.75);
    expect(x).toBeCloseTo(0.5783, 4);
    expect(y).toBeGreaterThan(0.5);
  });
});

describe("tilesIn", () => {
  it("is the one world tile at zoom 0", () => {
    expect(tilesIn(BASEMAP_BOUNDS, 0)).toEqual([{ z: 0, x: 0, y: 0 }]);
  });

  it("covers Pretoria with a few tiles at zoom 10, row by row", () => {
    const tiles = tilesIn(BASEMAP_BOUNDS, 10);
    expect(tiles[0]).toEqual({ z: 10, x: 591, y: 587 });
    expect(tiles.length).toBeGreaterThan(1);
    expect(tiles.every((tile) => tile.z === 10)).toBe(true);
  });

  it("stays inside the world at its edges", () => {
    expect(tilesIn([-180, -85.05, 180, 85.05], 1)).toHaveLength(4);
  });
});

describe("tileFile and parseTilePath", () => {
  it("write a tile's file under the template's folder", () => {
    expect(tileFile({ z: 12, x: 2365, y: 2338 })).toBe(
      "tiles/pretoria/12/2365/2338.mvt"
    );
    expect(TILE_TEMPLATE.startsWith("/tiles/pretoria/")).toBe(true);
  });

  it("read a tile's address back from its path", () => {
    expect(parseTilePath("/tiles/pretoria/12/2365/2338.mvt")).toEqual({
      z: 12,
      x: 2365,
      y: 2338,
    });
  });

  it("ignore any other path", () => {
    expect(parseTilePath("/tiles/pretoria/12/2365.mvt")).toBeUndefined();
    expect(parseTilePath("/tiles/other/1/2/3.mvt")).toBeUndefined();
  });
});
