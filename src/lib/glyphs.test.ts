import { PbfReader } from "pbf";
import { describe, expect, it } from "vitest";
import {
  encodeGlyphs,
  GLYPH_CODE_POINTS,
  GLYPH_TEMPLATE,
  type Glyph,
  glyphFile,
  glyphRanges,
  LABEL_FONTS,
  parseGlyphPath,
  rangeName,
  toGlyph,
} from "./glyphs";

interface Decoded {
  name?: string;
  range?: string;
  glyphs: Partial<Glyph>[];
}

/** Reads a glyph file back the way MapLibre does. */
function decode(bytes: Uint8Array): Decoded[] {
  return new PbfReader(bytes).readFields((tag, stacks: Decoded[], pbf) => {
    if (tag !== 1) return;
    stacks.push(
      pbf.readMessage(
        (field, stack: Decoded, reader) => {
          if (field === 1) stack.name = reader.readString();
          else if (field === 2) stack.range = reader.readString();
          else if (field === 3) {
            stack.glyphs.push(
              reader.readMessage((key, glyph: Partial<Glyph>, inner) => {
                if (key === 1) glyph.id = inner.readVarint();
                else if (key === 2) glyph.bitmap = inner.readBytes();
                else if (key === 3) glyph.width = inner.readVarint();
                else if (key === 4) glyph.height = inner.readVarint();
                else if (key === 5) glyph.left = inner.readSVarint();
                else if (key === 6) glyph.top = inner.readSVarint();
                else if (key === 7) glyph.advance = inner.readVarint();
              }, {})
            );
          }
        },
        { glyphs: [] }
      )
    );
  }, []);
}

describe("GLYPH_CODE_POINTS", () => {
  it("covers printable Latin-1 and typographic punctuation, not controls", () => {
    expect(GLYPH_CODE_POINTS).toContain(32);
    expect(GLYPH_CODE_POINTS).toContain("é".codePointAt(0));
    expect(GLYPH_CODE_POINTS).toContain("’".codePointAt(0));
    expect(GLYPH_CODE_POINTS).not.toContain(10);
    expect(GLYPH_CODE_POINTS).not.toContain(0x85);
  });
});

describe("glyphRanges", () => {
  it("groups code points by the 256-wide range MapLibre asks for", () => {
    expect(glyphRanges([65, 66, 0x2019, 0x2014])).toEqual(
      new Map([
        [0, [65, 66]],
        [8192, [0x2019, 0x2014]],
      ])
    );
  });
});

describe("rangeName", () => {
  it("names a range by its first and last code point", () => {
    expect(rangeName(0)).toBe("0-255");
    expect(rangeName(8192)).toBe("8192-8447");
  });
});

describe("glyph paths", () => {
  it("fills the template for one font and range", () => {
    expect(GLYPH_TEMPLATE).toBe("/glyphs/{fontstack}/{range}.pbf");
    expect(glyphFile(LABEL_FONTS.regular, 0)).toBe("glyphs/label/0-255.pbf");
  });

  it("reads a font and range back from a request path", () => {
    expect(parseGlyphPath("/glyphs/label-strong/8192-8447.pbf")).toEqual({
      fontstack: "label-strong",
      start: 8192,
    });
  });

  it("ignores other paths, unknown fonts and ranges that do not start a block", () => {
    expect(parseGlyphPath("/tiles/pretoria/1/2/3.mvt")).toBeUndefined();
    expect(parseGlyphPath("/glyphs/other/0-255.pbf")).toBeUndefined();
    expect(parseGlyphPath("/glyphs/label/1-256.pbf")).toBeUndefined();
    expect(parseGlyphPath("/glyphs/label/0-511.pbf")).toBeUndefined();
  });
});

describe("toGlyph", () => {
  it("moves a drawn glyph onto MapLibre's baseline and whole pixels", () => {
    const data = new Uint8ClampedArray(19 * 24).fill(7);
    const glyph = toGlyph(65, {
      data,
      width: 19,
      height: 24,
      glyphWidth: 13,
      glyphHeight: 18,
      glyphTop: 18,
      glyphLeft: 1,
      glyphAdvance: 14.4,
    });
    expect(glyph).toMatchObject({
      id: 65,
      width: 13,
      height: 18,
      left: 2,
      top: -9,
      advance: 14,
    });
    expect(glyph.bitmap).toEqual(new Uint8Array(19 * 24).fill(7));
  });
});

describe("encodeGlyphs", () => {
  it("writes one font stack that MapLibre can read back", () => {
    const glyph: Glyph = {
      id: 65,
      bitmap: new Uint8Array([1, 2, 3]),
      width: 13,
      height: 18,
      left: -1,
      top: -10,
      advance: 14,
    };
    const [stack] = decode(encodeGlyphs("label", 0, [glyph]));
    expect(stack).toEqual({ name: "label", range: "0-255", glyphs: [glyph] });
  });
});
