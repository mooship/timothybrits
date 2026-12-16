import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { PMTiles, type Source } from "pmtiles";
import type { GridPoint } from "./sketch";
import { type Bounds, type TileId, tilesIn } from "./tiles";

/** Reads a PMTiles archive that is already in memory. */
export function openArchive(bytes: Uint8Array): PMTiles {
  // A Node Buffer's `slice` is a view on a shared pool, so copy it once into a
  // plain array whose `slice` copies.
  const archive = Uint8Array.from(bytes);
  const source: Source = {
    getKey: () => "basemap",
    getBytes: async (offset, length) => ({
      data: archive.slice(offset, offset + length).buffer,
    }),
  };
  return new PMTiles(source);
}

/** A tile from the archive, decompressed and ready to serve or decode. */
export interface StoredTile {
  tile: TileId;
  data: Uint8Array;
}

/** Every tile the archive holds inside `bounds`, from zoom 0 to `maxZoom`. */
export async function readTiles(
  archive: PMTiles,
  bounds: Bounds,
  maxZoom: number
): Promise<StoredTile[]> {
  const stored: StoredTile[] = [];
  for (let z = 0; z <= maxZoom; z += 1) {
    for (const tile of tilesIn(bounds, z)) {
      const found = await archive.getZxy(tile.z, tile.x, tile.y);
      if (found) stored.push({ tile, data: new Uint8Array(found.data) });
    }
  }
  return stored;
}

/**
One decoded feature: its kind (`major_road`), its finer kind (`primary`), its
name, its road numbers (`N1;N4`) and its lines, rings or points in the tile's
grid.
*/
export interface GridFeature {
  kind: string;
  detail: string;
  name: string;
  ref: string;
  extent: number;
  lines: GridPoint[][];
}

/** A feature property as text, empty when the feature lacks it. */
function text(value: unknown): string {
  return value === undefined ? "" : String(value);
}

/** The features of one layer of a tile, optionally only some kinds. */
export function decodeLayer(
  data: Uint8Array,
  layerName: string,
  kinds?: ReadonlySet<string>
): GridFeature[] {
  const layer = new VectorTile(new PbfReader(data)).layers[layerName];
  if (!layer) return [];
  const features: GridFeature[] = [];
  for (let i = 0; i < layer.length; i += 1) {
    const feature = layer.feature(i);
    const kind = text(feature.properties.kind);
    if (kinds && !kinds.has(kind)) continue;
    features.push({
      kind,
      detail: text(feature.properties.kind_detail),
      name: text(feature.properties.name),
      ref: text(feature.properties.ref),
      extent: layer.extent,
      lines: feature
        .loadGeometry()
        .map((line) => line.map(({ x, y }) => ({ x, y }))),
    });
  }
  return features;
}
