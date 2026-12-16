import { describe, expect, it } from "vitest";
import {
  decodeElevation,
  ELEVATION_MIN_ZOOM,
  ELEVATION_ZOOM,
  elevationAt,
  elevationFile,
  elevationMosaic,
  elevationTile,
  elevationTiles,
  parseElevationPath,
  type Raster,
  shadowMask,
} from "./elevation";
import { type Bounds, type TileId, tilesIn, toWorld } from "./tiles";

/** Encodes metres as a terrarium pixel. */
function encode(metres: number): [number, number, number] {
  const value = metres + 32768;
  return [Math.floor(value / 256), Math.floor(value) % 256, 0];
}

/** A raster whose every pixel holds `height(column, row)` metres. */
function raster(
  width: number,
  height: number,
  heightAt: (column: number, row: number) => number
): Raster {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const i = (row * width + column) * 4;
      data.set([...encode(heightAt(column, row)), 255], i);
    }
  }
  return { width, height, data };
}

/** One tile at the elevation zoom, somewhere in Pretoria. */
const ONE_TILE: Bounds = [28.2, -25.76, 28.21, -25.75];
const [corner] = tilesIn(ONE_TILE, ELEVATION_ZOOM) as [TileId];

describe("decodeElevation", () => {
  it("reads metres from terrarium red, green and blue", () => {
    expect(decodeElevation(128, 0, 0)).toBe(0);
    expect(decodeElevation(133, 76, 128)).toBe(1356.5);
  });
});

describe("elevationMosaic", () => {
  it("places the raster at the first tile over the bounds", () => {
    const mosaic = elevationMosaic(
      raster(1, 1, () => 0),
      ONE_TILE
    );
    expect(mosaic.left).toBe(corner.x);
    expect(mosaic.top).toBe(corner.y);
  });
});

describe("elevationAt", () => {
  const mosaic = elevationMosaic(
    raster(256, 256, (column) => 1000 + column),
    ONE_TILE
  );
  const scale = 2 ** ELEVATION_ZOOM;

  it("reads the pixel under a point", () => {
    const world: [number, number] = [
      (corner.x + 10.5 / 256) / scale,
      (corner.y + 0.5) / scale,
    ];
    expect(elevationAt(mosaic, world)).toBe(1010);
  });

  it("holds the edge value for a point off the raster", () => {
    expect(elevationAt(mosaic, [0, 0])).toBe(1000);
    expect(elevationAt(mosaic, [1, 1])).toBe(1255);
  });
});

describe("elevationTile", () => {
  const source = raster(256, 256, (column, row) => column + row * 256);
  const mosaic = elevationMosaic(source, ONE_TILE);

  it("copies its own tile at the elevation zoom", () => {
    const tile = elevationTile(mosaic, corner);
    expect(tile).toHaveLength(256 * 256 * 4);
    expect([...tile]).toEqual([...source.data]);
  });

  it("samples every other pixel a zoom further out", () => {
    const parent = {
      z: ELEVATION_ZOOM - 1,
      x: Math.floor(corner.x / 2),
      y: Math.floor(corner.y / 2),
    };
    const tile = elevationTile(mosaic, parent);
    const column = (corner.x % 2) * 128;
    const row = (corner.y % 2) * 128;
    const at = (row * 256 + column) * 4;
    // Each pixel out there spans two here, and the nearest to its centre is
    // the second of each pair: column 1, row 1.
    expect(decodeElevation(tile[at] ?? 0, tile[at + 1] ?? 0, 0)).toBe(257);
  });
});

describe("elevationTiles", () => {
  it("lists the tiles over the bounds from the first zoom to the last", () => {
    const tiles = elevationTiles(ONE_TILE);
    expect(tiles[0]?.z).toBe(ELEVATION_MIN_ZOOM);
    expect(tiles.at(-1)?.z).toBe(ELEVATION_ZOOM);
    expect(tiles).toContainEqual(corner);
  });
});

describe("elevationFile and parseElevationPath", () => {
  it("name a tile's file and read it back", () => {
    const tile = { z: 9, x: 295, y: 293 };
    expect(elevationFile(tile)).toBe("tiles/elevation/9/295/293.png");
    expect(parseElevationPath(`/${elevationFile(tile)}`)).toEqual(tile);
  });

  it("read nothing from another path", () => {
    expect(parseElevationPath("/tiles/pretoria/9/295/293.mvt")).toBeUndefined();
  });
});

describe("shadowMask", () => {
  const mosaicOf = (heightAt: (column: number, row: number) => number) =>
    elevationMosaic(raster(256, 256, heightAt), ONE_TILE);
  const [west, , east] = ONE_TILE;
  const shade = (mask: Raster) =>
    Math.max(...Array.from(mask.data).filter((_, i) => i % 4 === 0));

  it("keeps the map's proportions", () => {
    const mask = shadowMask(
      mosaicOf(() => 1000),
      ONE_TILE,
      40
    );
    const [left, top] = toWorld(west, ONE_TILE[3]);
    const [right, bottom] = toWorld(east, ONE_TILE[1]);
    expect(mask.width).toBe(40);
    expect(mask.height).toBe(
      Math.round((40 * (bottom - top)) / (right - left))
    );
    expect(mask.data).toHaveLength(mask.width * mask.height * 4);
  });

  it("leaves flat ground unshaded", () => {
    expect(
      shade(
        shadowMask(
          mosaicOf(() => 1000),
          ONE_TILE,
          40
        )
      )
    ).toBe(0);
  });

  it("shades a slope that faces away from the north-west sun", () => {
    const facingSouthEast = mosaicOf(
      (column, row) => 2000 - 2 * (column + row)
    );
    const facingNorthWest = mosaicOf(
      (column, row) => 1000 + 2 * (column + row)
    );
    expect(shade(shadowMask(facingSouthEast, ONE_TILE, 40))).toBeGreaterThan(0);
    expect(shade(shadowMask(facingNorthWest, ONE_TILE, 40))).toBe(0);
  });
});
