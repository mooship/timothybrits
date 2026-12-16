import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import {
  mapStyle,
  PALETTE_TOKENS,
  type Palette,
  RECORD_ICON,
  SIGHTINGS_PATH,
  withAlpha,
} from "./map-style";

const palette: Palette = {
  paper: "#f4f1ea",
  paperDeep: "#e9e4d8",
  inkSoft: "#3a3743",
  muted: "#5a5666",
  hairline: "#bdb7aa",
  sea: "#d9ece6",
  seaLine: "#9fcdc8",
  glow: "#8e80dc",
  pin: "#3a3486",
};

describe("withAlpha", () => {
  it("turns a hex colour into rgba", () => {
    expect(withAlpha("#8e80dc", 0.5)).toBe("rgba(142, 128, 220, 0.5)");
    expect(withAlpha(" #FFFFFF ", 1)).toBe("rgba(255, 255, 255, 1)");
  });

  it("refuses anything but #rrggbb", () => {
    expect(() => withAlpha("rebeccapurple", 1)).toThrow(/#rrggbb/);
  });
});

describe("PALETTE_TOKENS", () => {
  it("names custom properties that tokens.css defines", () => {
    const css = readFileSync(join(__dirname, "../styles/tokens.css"), "utf8");
    for (const token of Object.values(PALETTE_TOKENS)) {
      expect(css).toContain(`${token}:`);
    }
  });
});

describe("mapStyle", () => {
  const style = mapStyle(palette, "https://example.com");

  it("is a valid MapLibre style", () => {
    expect(validateStyleMin(style)).toEqual([]);
  });

  it("loads tiles and records from the site itself", () => {
    expect(style.sources.basemap).toMatchObject({
      tiles: ["https://example.com/tiles/pretoria/{z}/{x}/{y}.mvt"],
      maxzoom: 14,
    });
    expect(style.sources.sightings).toMatchObject({
      data: `https://example.com${SIGHTINGS_PATH}`,
    });
  });

  it("draws no text, so it needs no font files", () => {
    expect(style.glyphs).toBeUndefined();
    for (const layer of style.layers) {
      expect(JSON.stringify(layer)).not.toContain("text-field");
    }
  });

  it("paints with the palette and shows each record as a marker", () => {
    const paper = style.layers.find((layer) => layer.id === "paper");
    expect(paper).toMatchObject({ paint: { "background-color": "#f4f1ea" } });
    const rivers = style.layers.find((layer) => layer.id === "rivers");
    expect(rivers).toMatchObject({ type: "line", "source-layer": "water" });
    const records = style.layers.find((layer) => layer.id === "sightings");
    expect(records).toMatchObject({ layout: { "icon-image": RECORD_ICON } });
  });
});
