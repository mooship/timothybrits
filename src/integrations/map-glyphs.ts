import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import TinySDF from "@mapbox/tiny-sdf";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import type { AstroIntegration } from "astro";
import {
  encodeGlyphs,
  GLYPH_CODE_POINTS,
  glyphFile,
  glyphRanges,
  LABEL_FONTS,
  parseGlyphPath,
  toGlyph,
} from "../lib/glyphs.ts";

const require = createRequire(import.meta.url);

/** Each label font, drawn from the site's own mono face. */
const FACES = [
  { fontstack: LABEL_FONTS.regular, weight: 400 },
  { fontstack: LABEL_FONTS.strong, weight: 600 },
];

/** Draws with a Node canvas, since tiny-sdf expects a browser one. */
class NodeSDF extends TinySDF {
  _createCanvas(size: number) {
    return createCanvas(size, size) as unknown as HTMLCanvasElement;
  }
}

/** Draws one font's glyph files, keyed by the path each is served at. */
function drawFace(fontstack: string, weight: number): Map<string, Uint8Array> {
  const family = `map-${fontstack}`;
  GlobalFonts.registerFromPath(
    require.resolve(
      `@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff`
    ),
    family
  );
  const sdf = new NodeSDF({
    fontSize: 24,
    buffer: 3,
    radius: 8,
    cutoff: 0.25,
    fontFamily: family,
  });
  const files = new Map<string, Uint8Array>();
  for (const [start, codePoints] of glyphRanges(GLYPH_CODE_POINTS)) {
    const glyphs = codePoints.map((codePoint) =>
      toGlyph(codePoint, sdf.draw(String.fromCodePoint(codePoint)))
    );
    files.set(
      `/${glyphFile(fontstack, start)}`,
      encodeGlyphs(fontstack, start, glyphs)
    );
  }
  return files;
}

/** Draws every glyph file once and keeps them. */
let drawn: Map<string, Uint8Array> | undefined;
function glyphFiles(): Map<string, Uint8Array> {
  drawn ??= new Map(
    FACES.flatMap(({ fontstack, weight }) => [...drawFace(fontstack, weight)])
  );
  return drawn;
}

/**
Draws the live map's label glyphs from the site's mono font at build time, as
signed distance fields in MapLibre's glyph format, so the map's labels need no
font server. `astro dev` serves the same files from memory.
*/
export function mapGlyphs(): AstroIntegration {
  return {
    name: "map-glyphs",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use((request, response, next) => {
          const path = request.url?.split("?")[0] ?? "";
          if (!parseGlyphPath(path)) return next();
          const file = glyphFiles().get(path);
          if (!file) {
            response.statusCode = 404;
            return response.end();
          }
          response.setHeader("Content-Type", "application/x-protobuf");
          response.end(file);
        });
      },
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const files = glyphFiles();
        for (const [path, data] of files) {
          const target = `${root}${path}`;
          await mkdir(dirname(target), { recursive: true });
          await writeFile(target, data);
        }
        logger.info(`wrote ${files.size} label glyph files`);
      },
    },
  };
}
