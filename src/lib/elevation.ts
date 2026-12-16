import { type Bounds, type TileId, tilesIn, toWorld } from "./tiles";

/** The zoom level the elevations are kept at, about 70 metres a pixel here. */
export const ELEVATION_ZOOM = 11;

/** The furthest-out zoom level that gets elevation tiles of its own. */
export const ELEVATION_MIN_ZOOM = 8;

/** Where the elevation tiles are served from, as a MapLibre tile template. */
export const ELEVATION_TEMPLATE = "/tiles/elevation/{z}/{x}/{y}.png";

/**
Where the drawing's shading is served: the shaded side of the ridges in the
opening view, as a grey mask.
*/
export const RELIEF_PATH = "/tiles/elevation/relief.png";

const TILE_SIZE = 256;

/** RGBA pixels, row by row, as a canvas gives and takes them. */
export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/**
A terrarium-encoded elevation raster made of whole tiles at `ELEVATION_ZOOM`,
with the column and row of its top-left tile.
*/
export interface Mosaic {
  raster: Raster;
  left: number;
  top: number;
}

/** Places a raster that starts at the first elevation tile over `bounds`. */
export function elevationMosaic(raster: Raster, bounds: Bounds): Mosaic {
  const [west, , , north] = bounds;
  const [x, y] = toWorld(west, north);
  const scale = 2 ** ELEVATION_ZOOM;
  return { raster, left: Math.floor(x * scale), top: Math.floor(y * scale) };
}

/** Metres above sea level from a terrarium pixel's red, green and blue. */
export function decodeElevation(red: number, green: number, blue: number) {
  return red * 256 + green + blue / 256 - 32768;
}

/** Where the pixel under a world point starts in the data, held to the edge. */
function pixelAt(
  { raster, left, top }: Mosaic,
  [x, y]: readonly [number, number]
) {
  const scale = 2 ** ELEVATION_ZOOM * TILE_SIZE;
  const hold = (n: number, size: number) =>
    Math.min(size - 1, Math.max(0, Math.floor(n)));
  const column = hold(x * scale - left * TILE_SIZE, raster.width);
  const row = hold(y * scale - top * TILE_SIZE, raster.height);
  return (row * raster.width + column) * 4;
}

/** The elevation under a Web Mercator world point, in metres. */
export function elevationAt(
  mosaic: Mosaic,
  world: readonly [number, number]
): number {
  const i = pixelAt(mosaic, world);
  const { data } = mosaic.raster;
  return decodeElevation(
    Number(data[i]),
    Number(data[i + 1]),
    Number(data[i + 2])
  );
}

/**
Draws one elevation tile from the mosaic, taking the nearest pixel for each of
its own, so a tile further out keeps the terrarium values whole.
*/
export function elevationTile(mosaic: Mosaic, tile: TileId): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(TILE_SIZE * TILE_SIZE * 4);
  const scale = 2 ** tile.z;
  for (let row = 0; row < TILE_SIZE; row += 1) {
    for (let column = 0; column < TILE_SIZE; column += 1) {
      const from = pixelAt(mosaic, [
        (tile.x + (column + 0.5) / TILE_SIZE) / scale,
        (tile.y + (row + 0.5) / TILE_SIZE) / scale,
      ]);
      pixels.set(
        mosaic.raster.data.subarray(from, from + 4),
        (row * TILE_SIZE + column) * 4
      );
    }
  }
  return pixels;
}

/** Every elevation tile over `bounds`, from the furthest zoom in. */
export function elevationTiles(bounds: Bounds): TileId[] {
  const tiles: TileId[] = [];
  for (let z = ELEVATION_MIN_ZOOM; z <= ELEVATION_ZOOM; z += 1) {
    tiles.push(...tilesIn(bounds, z));
  }
  return tiles;
}

/** The file an elevation tile is written to, relative to the site root. */
export function elevationFile({ z, x, y }: TileId): string {
  return ELEVATION_TEMPLATE.slice(1)
    .replace("{z}", String(z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
}

/** Reads an elevation tile's address back from a request path, or undefined. */
export function parseElevationPath(pathname: string): TileId | undefined {
  const match = /^\/tiles\/elevation\/(\d+)\/(\d+)\/(\d+)\.png$/.exec(pathname);
  if (!match) return undefined;
  const [z, x, y] = match.slice(1).map(Number) as [number, number, number];
  return { z, x, y };
}

/**
The sun the drawing is lit by, from the north-west and 45 degrees up, as how
far it lies east, north and up.
*/
const SUN_ALTITUDE = Math.PI / 4;
const SUN = {
  east: -Math.SQRT1_2 * Math.cos(SUN_ALTITUDE),
  north: Math.SQRT1_2 * Math.cos(SUN_ALTITUDE),
};
/** The ridges here rise a few hundred metres, so they are drawn steeper. */
const EXAGGERATION = 3;
const EARTH_METRES = 40_075_016.686;

/**
Shades `bounds` from the mosaic as a mask `width` pixels wide: grey where a
slope turns from the sun, darker the more it turns, and black on flat ground
and sunlit slopes. Used as a luminance mask, it lets a shadow colour through
only on the shaded sides of the ridges.
*/
export function shadowMask(
  mosaic: Mosaic,
  bounds: Bounds,
  width: number
): Raster {
  const [west, south, east, north] = bounds;
  const [left, top] = toWorld(west, north);
  const [right, bottom] = toWorld(east, south);
  const step = (right - left) / width;
  const height = Math.round((bottom - top) / step);
  const middle = Math.atan(Math.sinh(Math.PI * (1 - (top + bottom))));
  const metres = step * EARTH_METRES * Math.cos(middle);
  const elevation = (column: number, row: number) =>
    elevationAt(mosaic, [
      left + (Math.min(width - 1, Math.max(0, column)) + 0.5) * step,
      top + (Math.min(height - 1, Math.max(0, row)) + 0.5) * step,
    ]);
  const flat = Math.sin(SUN_ALTITUDE);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const east =
        (elevation(column + 1, row) - elevation(column - 1, row)) /
        (2 * metres);
      const south =
        (elevation(column, row + 1) - elevation(column, row - 1)) /
        (2 * metres);
      const light =
        (flat -
          EXAGGERATION * east * SUN.east +
          EXAGGERATION * south * SUN.north) /
        Math.hypot(1, EXAGGERATION * east, EXAGGERATION * south);
      const shadow = Math.round(Math.max(0, (flat - light) / flat) * 255);
      data.set([shadow, shadow, shadow, 255], (row * width + column) * 4);
    }
  }
  return { width, height, data };
}
