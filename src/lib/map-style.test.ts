import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import type { LayerSpecification } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import { LABEL_FONTS } from "./glyphs";
import {
  mapStyle,
  PALETTE_TOKENS,
  type Palette,
  RECORD_ICON,
  SIGHTINGS_PATH,
  withAlpha,
} from "./map-style";

const palette: Palette = {
  surface: "#f4f1ea",
  surfaceRaised: "#e9e4d8",
  text: "#1c1b22",
  textSoft: "#3a3743",
  textMuted: "#5a5666",
  border: "#bdb7aa",
  sea: "#d9ece6",
  seaLine: "#9fcdc8",
  glow: "#8e80dc",
  pin: "#3a3486",
  relief: "#c6bca5",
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

  const layer = (id: string): LayerSpecification | undefined =>
    style.layers.find((each) => each.id === id);

  it("draws its labels with glyphs from the site", () => {
    expect(style.glyphs).toBe(
      "https://example.com/glyphs/{fontstack}/{range}.pbf"
    );
  });

  it("sets every label in a label font, on a surface halo", () => {
    const labels = style.layers.filter(
      (each) => each.type === "symbol" && each.layout?.["text-field"]
    );
    expect(labels.length).toBeGreaterThan(3);
    const fonts: string[] = Object.values(LABEL_FONTS);
    for (const label of labels) {
      expect(label.type === "symbol" && label.layout?.["text-font"]).toSatisfy(
        (stack: unknown) =>
          Array.isArray(stack) && stack.every((font) => fonts.includes(font))
      );
      expect(label).toMatchObject({ paint: { "text-halo-color": "#f4f1ea" } });
    }
  });

  it("names suburbs only from the zoom the basemap gives them", () => {
    expect(layer("suburb-names")).toMatchObject({
      "source-layer": "places",
      filter: expect.arrayContaining([[">=", ["zoom"], ["get", "min_zoom"]]]),
    });
  });

  it("names streets along the street, the main roads first", () => {
    const main = layer("main-road-names");
    const minor = layer("street-names");
    expect(main).toMatchObject({
      layout: { "symbol-placement": "line" },
    });
    expect(minor).toMatchObject({ layout: { "symbol-placement": "line" } });
    expect(main?.minzoom).toBeLessThan(minor?.minzoom ?? 0);
  });

  it("shades the ridges from the site's own elevation tiles", () => {
    expect(style.sources.elevation).toMatchObject({
      type: "raster-dem",
      encoding: "terrarium",
      tiles: ["https://example.com/tiles/elevation/{z}/{x}/{y}.png"],
      maxzoom: 11,
    });
    expect(layer("ridges")).toMatchObject({
      type: "hillshade",
      source: "elevation",
      paint: { "hillshade-shadow-color": "#c6bca5" },
    });
    const ids = style.layers.map((each) => each.id);
    expect(ids.indexOf("ridges")).toBeGreaterThan(ids.indexOf("open-land"));
    expect(ids.indexOf("ridges")).toBeLessThan(ids.indexOf("minor-roads"));
  });

  it("names the landmarks and suburbs from the first view, over the records", () => {
    expect(style.sources.places).toMatchObject({ type: "geojson" });
    const ids = style.layers.map((each) => each.id);
    for (const id of ["place-marks", "place-names", "area-names"]) {
      expect(layer(id)?.minzoom ?? 0, id).toBeLessThanOrEqual(9);
      expect(ids.indexOf(id), id).toBeGreaterThan(ids.indexOf("sightings"));
    }
    expect(ids.indexOf("place-names")).toBeGreaterThan(
      ids.indexOf("area-names")
    );
  });

  it("leaves the named places out of the basemap's own labels", () => {
    for (const id of ["suburb-names", "park-names", "landmark-names"]) {
      expect(JSON.stringify(layer(id)), id).toContain(
        "Loftus Versfeld Stadium"
      );
    }
  });

  it("names the Apies along its course from the first view", () => {
    expect(layer("apies-name")).toMatchObject({
      minzoom: 9,
      layout: { "text-field": "Apies River", "symbol-placement": "line" },
    });
    expect(JSON.stringify(layer("river-names"))).toContain("Apies");
  });

  it("credits the elevation data", () => {
    expect(JSON.stringify(style.sources.elevation)).toContain("Copernicus");
  });

  it("keeps labels under the records", () => {
    const ids = style.layers.map((each) => each.id);
    expect(ids.indexOf("suburb-names")).toBeLessThan(ids.indexOf("sightings"));
  });

  it("paints with the palette and shows each record as a marker", () => {
    const surface = style.layers.find((layer) => layer.id === "surface");
    expect(surface).toMatchObject({ paint: { "background-color": "#f4f1ea" } });
    const rivers = style.layers.find((layer) => layer.id === "rivers");
    expect(rivers).toMatchObject({ type: "line", "source-layer": "water" });
    const records = style.layers.find((layer) => layer.id === "sightings");
    expect(records).toMatchObject({ layout: { "icon-image": RECORD_ICON } });
  });
});
