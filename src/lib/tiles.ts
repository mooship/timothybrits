/** West, south, east and north edges in degrees. */
export type Bounds = readonly [number, number, number, number];

/** The area the Pretoria basemap covers, and the jacaranda records with it. */
export const BASEMAP_BOUNDS: Bounds = [27.95, -25.95, 28.45, -25.55];

/** Widens `bounds` by `margin` degrees on every side. */
export function padBounds(bounds: Bounds, margin: number): Bounds {
  const [west, south, east, north] = bounds;
  return [west - margin, south - margin, east + margin, north + margin];
}

/** The most detailed zoom level in the basemap. */
export const BASEMAP_MAX_ZOOM = 14;

/** Where the basemap's tiles are served from, as a MapLibre tile template. */
export const TILE_TEMPLATE = "/tiles/pretoria/{z}/{x}/{y}.mvt";

/** A tile's address: zoom, column and row. */
export interface TileId {
  z: number;
  x: number;
  y: number;
}

/**
Projects a longitude and latitude to Web Mercator world coordinates, where
the whole world spans 0 to 1 on each axis and y grows southwards.
*/
export function toWorld(lon: number, lat: number): [number, number] {
  const sin = Math.sin((lat * Math.PI) / 180);
  const x = (lon + 180) / 360;
  const y = 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
  return [x, y];
}

/** Every tile at zoom `z` that touches `bounds`, row by row. */
export function tilesIn(bounds: Bounds, z: number): TileId[] {
  const [west, south, east, north] = bounds;
  const scale = 2 ** z;
  const last = scale - 1;
  const clamp = (n: number) => Math.min(last, Math.max(0, Math.floor(n)));
  const [left, top] = toWorld(west, north);
  const [right, bottom] = toWorld(east, south);
  const tiles: TileId[] = [];
  for (let y = clamp(top * scale); y <= clamp(bottom * scale); y += 1) {
    for (let x = clamp(left * scale); x <= clamp(right * scale); x += 1) {
      tiles.push({ z, x, y });
    }
  }
  return tiles;
}

/** The file a tile is written to, relative to the site root. */
export function tileFile({ z, x, y }: TileId): string {
  return TILE_TEMPLATE.slice(1)
    .replace("{z}", String(z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
}

/** Reads a tile's address back from a request path, or undefined. */
export function parseTilePath(pathname: string): TileId | undefined {
  const match = /^\/tiles\/pretoria\/(\d+)\/(\d+)\/(\d+)\.mvt$/.exec(pathname);
  if (!match) return undefined;
  const [z, x, y] = match.slice(1).map(Number) as [number, number, number];
  return { z, x, y };
}
