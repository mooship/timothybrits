import { PbfWriter } from "pbf";

/** Where the map's label glyphs are served, in MapLibre's template. */
export const GLYPH_TEMPLATE = "/glyphs/{fontstack}/{range}.pbf";

/** The font stacks the map's labels use, named by role. */
export const LABEL_FONTS = {
  regular: "label",
  strong: "label-strong",
} as const;

const FONT_NAMES: readonly string[] = Object.values(LABEL_FONTS);

const RANGE_SIZE = 256;

/** Every code point in `[from, to]`. */
function span(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

/**
The characters the labels can draw: printable Latin-1, which covers the
Afrikaans and English place names, and the general punctuation block for
curly quotes and dashes. Any other character falls back to a browser font after MapLibre fails to fetch its range.
*/
export const GLYPH_CODE_POINTS: readonly number[] = [
  ...span(0x20, 0x7e),
  ...span(0xa0, 0xff),
  ...span(0x2000, 0x206f),
];

/** Groups code points by the 256-wide range that MapLibre asks for. */
export function glyphRanges(
  codePoints: readonly number[]
): Map<number, number[]> {
  const ranges = new Map<number, number[]>();
  for (const codePoint of codePoints) {
    const start = codePoint - (codePoint % RANGE_SIZE);
    ranges.set(start, [...(ranges.get(start) ?? []), codePoint]);
  }
  return ranges;
}

/** MapLibre's name for the range starting at `start`, such as `0-255`. */
export function rangeName(start: number): string {
  return `${start}-${start + RANGE_SIZE - 1}`;
}

/** The file one font's range is written to, relative to the site root. */
export function glyphFile(fontstack: string, start: number): string {
  return GLYPH_TEMPLATE.slice(1)
    .replace("{fontstack}", fontstack)
    .replace("{range}", rangeName(start));
}

/** Reads the font and range out of a glyph request path. */
export function parseGlyphPath(
  pathname: string
): { fontstack: string; start: number } | undefined {
  const match = /^\/glyphs\/([a-z-]+)\/(\d+)-(\d+)\.pbf$/.exec(pathname);
  if (!match) return undefined;
  const [fontstack, first, last] = match.slice(1) as [string, string, string];
  const start = Number(first);
  if (!FONT_NAMES.includes(fontstack)) return undefined;
  if (start % RANGE_SIZE !== 0 || Number(last) !== start + RANGE_SIZE - 1) {
    return undefined;
  }
  return { fontstack, start };
}

/** A glyph as `@mapbox/tiny-sdf` draws it. */
export interface SdfGlyph {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  glyphWidth: number;
  glyphHeight: number;
  glyphTop: number;
  glyphLeft: number;
  glyphAdvance: number;
}

/** One glyph in MapLibre's glyph format: a signed distance field and metrics. */
export interface Glyph {
  id: number;
  bitmap: Uint8Array;
  width: number;
  height: number;
  left: number;
  top: number;
  advance: number;
}

/**
Turns a glyph drawn at 24px with a 3px buffer into MapLibre's metrics, with the
same baseline and left offsets MapLibre applies when it draws glyphs itself.
*/
export function toGlyph(id: number, sdf: SdfGlyph): Glyph {
  return {
    id,
    bitmap: Uint8Array.from(sdf.data),
    width: sdf.glyphWidth,
    height: sdf.glyphHeight,
    left: Math.round(sdf.glyphLeft + 0.5),
    top: Math.round(sdf.glyphTop - 27.5),
    advance: Math.round(sdf.glyphAdvance),
  };
}

/** Writes one font's range of glyphs as a glyph protocol buffer. */
export function encodeGlyphs(
  fontstack: string,
  start: number,
  glyphs: readonly Glyph[]
): Uint8Array {
  const pbf = new PbfWriter();
  pbf.writeMessage(
    1,
    (_: unknown, writer: PbfWriter) => {
      writer.writeStringField(1, fontstack);
      writer.writeStringField(2, rangeName(start));
      for (const glyph of glyphs) {
        writer.writeMessage(
          3,
          (one: Glyph, inner: PbfWriter) => {
            inner.writeVarintField(1, one.id);
            inner.writeBytesField(2, one.bitmap);
            inner.writeVarintField(3, one.width);
            inner.writeVarintField(4, one.height);
            inner.writeSVarintField(5, one.left);
            inner.writeSVarintField(6, one.top);
            inner.writeVarintField(7, one.advance);
          },
          glyph
        );
      }
    },
    undefined
  );
  return pbf.finish();
}
