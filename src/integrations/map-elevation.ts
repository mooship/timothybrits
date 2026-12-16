import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import sharp from "sharp";
import {
  elevationFile,
  elevationMosaic,
  elevationTile,
  elevationTiles,
  type Mosaic,
  parseElevationPath,
  RELIEF_PATH,
  shadowMask,
} from "../lib/elevation.ts";
import { VIEW_BOUNDS } from "../lib/pretoria.ts";
import { BASEMAP_BOUNDS } from "../lib/tiles.ts";

const MOSAIC = new URL("../data/pretoria-elevation.png", import.meta.url);

/** About one elevation pixel to one mask pixel over the opening view. */
const RELIEF_WIDTH = 360;

/** Reads the elevation mosaic once and keeps it. */
let mosaic: Promise<Mosaic> | undefined;
function readMosaic(): Promise<Mosaic> {
  mosaic ??= sharp(fileURLToPath(MOSAIC))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
    .then(({ data, info }) =>
      elevationMosaic(
        {
          width: info.width,
          height: info.height,
          data: new Uint8ClampedArray(
            data.buffer,
            data.byteOffset,
            data.length
          ),
        },
        BASEMAP_BOUNDS
      )
    );
  return mosaic;
}

/** Every file this integration serves, by its path on the site. */
async function elevationFiles(): Promise<Map<string, Buffer>> {
  const source = await readMosaic();
  const files = new Map<string, Buffer>();
  for (const tile of elevationTiles(BASEMAP_BOUNDS)) {
    const pixels = elevationTile(source, tile);
    files.set(
      `/${elevationFile(tile)}`,
      await sharp(Buffer.from(pixels.buffer), {
        raw: { width: 256, height: 256, channels: 4 },
      })
        .removeAlpha()
        .png({ compressionLevel: 9 })
        .toBuffer()
    );
  }
  const mask = shadowMask(source, VIEW_BOUNDS, RELIEF_WIDTH);
  files.set(
    RELIEF_PATH,
    await sharp(Buffer.from(mask.data.buffer), {
      raw: { width: mask.width, height: mask.height, channels: 4 },
    })
      .extractChannel(0)
      .png({ compressionLevel: 9 })
      .toBuffer()
  );
  return files;
}

let served: Promise<Map<string, Buffer>> | undefined;

/**
Cuts the Pretoria elevation mosaic (`src/data/pretoria-elevation.png`, from
the Copernicus DEM) into terrarium tiles for the live map's ridge shading,
and shades the opening view for the drawing. `astro dev` serves the same
files from memory.
*/
export function mapElevation(): AstroIntegration {
  return {
    name: "map-elevation",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use(async (request, response, next) => {
          const path = request.url?.split("?")[0] ?? "";
          if (path !== RELIEF_PATH && !parseElevationPath(path)) return next();
          served ??= elevationFiles();
          const file = (await served).get(path);
          if (!file) {
            response.statusCode = 404;
            return response.end();
          }
          response.setHeader("Content-Type", "image/png");
          response.end(file);
        });
      },
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const files = await elevationFiles();
        for (const [path, data] of files) {
          const target = `${root}${path}`;
          await mkdir(dirname(target), { recursive: true });
          await writeFile(target, data);
        }
        logger.info(`wrote ${files.size} elevation files`);
      },
    },
  };
}
