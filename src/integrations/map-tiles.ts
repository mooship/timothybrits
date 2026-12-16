import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { openArchive, readTiles, type StoredTile } from "../lib/basemap.ts";
import {
  BASEMAP_BOUNDS,
  BASEMAP_MAX_ZOOM,
  parseTilePath,
  tileFile,
} from "../lib/tiles.ts";

const ARCHIVE = new URL("../data/pretoria.pmtiles", import.meta.url);

/** Reads the basemap's tiles once and keeps them. */
let tiles: Promise<StoredTile[]> | undefined;
function basemapTiles(): Promise<StoredTile[]> {
  tiles ??= readFile(ARCHIVE).then((bytes) =>
    readTiles(openArchive(bytes), BASEMAP_BOUNDS, BASEMAP_MAX_ZOOM)
  );
  return tiles;
}

/**
Unpacks the Pretoria basemap (`src/data/pretoria.pmtiles`) into one static
file per tile, so the map needs no tile server, no range requests and no API
key. `astro dev` serves the same tiles from memory.
*/
export function mapTiles(): AstroIntegration {
  return {
    name: "map-tiles",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use(async (request, response, next) => {
          const id = parseTilePath(request.url?.split("?")[0] ?? "");
          if (!id) return next();
          const found = (await basemapTiles()).find(
            ({ tile }) => tile.z === id.z && tile.x === id.x && tile.y === id.y
          );
          if (!found) {
            response.statusCode = 404;
            return response.end();
          }
          response.setHeader(
            "Content-Type",
            "application/vnd.mapbox-vector-tile"
          );
          response.end(found.data);
        });
      },
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const all = await basemapTiles();
        for (const { tile, data } of all) {
          const target = `${root}/${tileFile(tile)}`;
          await mkdir(dirname(target), { recursive: true });
          await writeFile(target, data);
        }
        logger.info(`wrote ${all.length} basemap tiles`);
      },
    },
  };
}
