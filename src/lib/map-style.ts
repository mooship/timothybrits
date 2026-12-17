import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  StyleSpecification,
} from "maplibre-gl";
import {
  ELEVATION_MIN_ZOOM,
  ELEVATION_TEMPLATE,
  ELEVATION_ZOOM,
} from "./elevation";
import { GLYPH_TEMPLATE, LABEL_FONTS } from "./glyphs";
import { basemapNamesToHide, placesCollection } from "./pretoria";
import {
  BASEMAP_BOUNDS,
  BASEMAP_MAX_ZOOM,
  type Bounds,
  TILE_TEMPLATE,
} from "./tiles";

/** The colours the map draws with, read from the site's tokens. */
export interface Palette {
  surface: string;
  surfaceRaised: string;
  text: string;
  textSoft: string;
  textMuted: string;
  border: string;
  sea: string;
  seaLine: string;
  glow: string;
  pin: string;
  relief: string;
}

/** The custom property behind each colour, so a restyle restyles the map. */
export const PALETTE_TOKENS: Record<keyof Palette, `--${string}`> = {
  surface: "--surface",
  surfaceRaised: "--surface-raised",
  text: "--text",
  textSoft: "--text-soft",
  textMuted: "--text-muted",
  border: "--border",
  sea: "--sea",
  seaLine: "--sea-line",
  glow: "--accent-tint",
  pin: "--pin",
  relief: "--relief",
};

/** The name of the record marker the page draws and adds to the map. */
export const RECORD_ICON = "record";

/** Where the sightings are served as GeoJSON. */
export const SIGHTINGS_PATH = "/maps/jacarandas.geojson";

/** Open land the basemap tints, so the ridges and parks read as green space. */
const OPEN_LAND = [
  "park",
  "nature_reserve",
  "golf_course",
  "forest",
  "wood",
  "grass",
  "meadow",
  "recreation_ground",
  "garden",
  "cemetery",
];

/** Named green places, labelled from the zoom the basemap gives each. */
const GREEN_PLACES = [
  "park",
  "nature_reserve",
  "golf_course",
  "garden",
  "zoo",
  "cemetery",
];

/** Places people find their way by, labelled close in. */
const LANDMARKS = [
  "museum",
  "university",
  "college",
  "hospital",
  "library",
  "mall",
  "stadium",
  "station",
];

/** The basemap's names for the Apies, which gets a label of its own. */
const APIES = ["Apies", "Apiesrivier"];

/** Leaves out the places the map names itself, so none is named twice. */
const NOT_NAMED_ALREADY: ExpressionSpecification = [
  "!",
  ["in", ["get", "name"], ["literal", basemapNamesToHide()]],
];

/** Turns `#rrggbb` into `rgba()` with the given opacity. */
export function withAlpha(hex: string, alpha: number): string {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!match) throw new Error(`Expected a #rrggbb colour, got "${hex}"`);
  const [r, g, b] = match.slice(1).map((part) => Number.parseInt(part, 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** A width that grows with the zoom level, for lines that thicken in close. */
function byZoom(...stops: number[]): ExpressionSpecification {
  return ["interpolate", ["exponential", 1.6], ["zoom"], ...stops];
}

/** Keeps a feature only from the zoom level the basemap says it belongs at. */
const FROM_ITS_ZOOM: ExpressionSpecification = [
  ">=",
  ["zoom"],
  ["get", "min_zoom"],
];

/** A label's look: a label font on a surface halo, so it reads over roads. */
function label(
  palette: Palette,
  layer: {
    id: string;
    sourceLayer: string;
    filter: FilterSpecification;
    minzoom: number;
    text: ExpressionSpecification | string;
    size: ExpressionSpecification | number;
    colour: string;
    strong?: boolean;
    alongLine?: boolean;
    caps?: boolean;
  }
): LayerSpecification {
  return {
    id: layer.id,
    type: "symbol",
    source: "basemap",
    "source-layer": layer.sourceLayer,
    minzoom: layer.minzoom,
    filter: layer.filter,
    layout: {
      "text-field": layer.text,
      "text-font": [layer.strong ? LABEL_FONTS.strong : LABEL_FONTS.regular],
      "text-size": layer.size,
      "text-max-width": 8,
      "text-letter-spacing": layer.caps ? 0.12 : 0.02,
      "text-transform": layer.caps ? "uppercase" : "none",
      "symbol-placement": layer.alongLine ? "line" : "point",
      "text-padding": 4,
    },
    paint: {
      "text-color": layer.colour,
      "text-halo-color": palette.surface,
      "text-halo-width": 1.6,
      "text-halo-blur": 0.4,
    },
  };
}

/** The map's credits: the basemap's and the records'. */
export const ATTRIBUTION = {
  basemap:
    '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>',
  sightings: '<a href="https://www.gbif.org">GBIF.org</a>',
  elevation:
    '<a href="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM">Copernicus DEM</a>',
};

/**
The jacaranda map's style: a quiet basemap with towns, suburbs, roads,
parks and water named as you zoom in, and the records on top, a soft glow when
zoomed out that opens into a marker for each record close in. `origin` makes
the tile, glyph and data addresses absolute, since MapLibre fetches them from a
worker.
*/
export function mapStyle(
  palette: Palette,
  origin: string,
  bounds: Bounds = BASEMAP_BOUNDS
): StyleSpecification {
  return {
    version: 8,
    glyphs: `${origin}${GLYPH_TEMPLATE}`,
    sources: {
      basemap: {
        type: "vector",
        tiles: [`${origin}${TILE_TEMPLATE}`],
        minzoom: 0,
        maxzoom: BASEMAP_MAX_ZOOM,
        bounds: [...bounds],
        attribution: ATTRIBUTION.basemap,
      },
      elevation: {
        type: "raster-dem",
        tiles: [`${origin}${ELEVATION_TEMPLATE}`],
        encoding: "terrarium",
        tileSize: 256,
        minzoom: ELEVATION_MIN_ZOOM,
        maxzoom: ELEVATION_ZOOM,
        bounds: [...bounds],
        attribution: ATTRIBUTION.elevation,
      },
      sightings: {
        type: "geojson",
        data: `${origin}${SIGHTINGS_PATH}`,
        attribution: ATTRIBUTION.sightings,
      },
      places: { type: "geojson", data: placesCollection() },
    },
    layers: [
      {
        id: "surface",
        type: "background",
        paint: { "background-color": palette.surface },
      },
      {
        id: "open-land",
        type: "fill",
        source: "basemap",
        "source-layer": "landuse",
        filter: ["in", ["get", "kind"], ["literal", OPEN_LAND]],
        paint: { "fill-color": palette.surfaceRaised },
      },
      {
        id: "water",
        type: "fill",
        source: "basemap",
        "source-layer": "water",
        filter: ["==", ["get", "kind"], "water"],
        paint: {
          "fill-color": palette.sea,
          "fill-outline-color": palette.seaLine,
        },
      },
      {
        id: "ridges",
        type: "hillshade",
        source: "elevation",
        paint: {
          "hillshade-shadow-color": palette.relief,
          "hillshade-highlight-color": "rgba(0, 0, 0, 0)",
          "hillshade-accent-color": "rgba(0, 0, 0, 0)",
          "hillshade-illumination-direction": 315,
          "hillshade-illumination-anchor": "map",
          "hillshade-exaggeration": [
            "interpolate",
            ["linear"],
            ["zoom"],
            9,
            0.5,
            14,
            0.3,
          ],
        },
      },
      {
        id: "rivers",
        type: "line",
        source: "basemap",
        "source-layer": "water",
        filter: ["in", ["get", "kind"], ["literal", ["river", "canal"]]],
        paint: {
          "line-color": palette.seaLine,
          "line-width": byZoom(10, 0.6, 16, 3),
        },
      },
      {
        id: "streams",
        type: "line",
        source: "basemap",
        "source-layer": "water",
        minzoom: 13,
        filter: ["in", ["get", "kind"], ["literal", ["stream", "drain"]]],
        paint: {
          "line-color": palette.seaLine,
          "line-width": byZoom(13, 0.4, 17, 1.5),
        },
      },
      {
        id: "buildings",
        type: "fill",
        source: "basemap",
        "source-layer": "buildings",
        minzoom: 14,
        paint: { "fill-color": palette.surfaceRaised },
      },
      {
        id: "railways",
        type: "line",
        source: "basemap",
        "source-layer": "roads",
        minzoom: 11,
        filter: ["==", ["get", "kind"], "rail"],
        paint: {
          "line-color": palette.textMuted,
          "line-width": byZoom(11, 0.6, 17, 1.6),
          "line-dasharray": [4, 2],
          "line-opacity": 0.6,
        },
      },
      {
        id: "paths",
        type: "line",
        source: "basemap",
        "source-layer": "roads",
        minzoom: 15,
        filter: ["==", ["get", "kind"], "path"],
        paint: {
          "line-color": palette.textMuted,
          "line-width": 0.8,
          "line-dasharray": [1, 1.5],
          "line-opacity": 0.6,
        },
      },
      {
        id: "minor-roads",
        type: "line",
        source: "basemap",
        "source-layer": "roads",
        minzoom: 12,
        filter: ["in", ["get", "kind"], ["literal", ["minor_road", "other"]]],
        paint: {
          "line-color": palette.border,
          "line-width": byZoom(12, 0.5, 17, 7),
        },
      },
      {
        id: "major-roads",
        type: "line",
        source: "basemap",
        "source-layer": "roads",
        filter: ["==", ["get", "kind"], "major_road"],
        paint: {
          "line-color": [
            "match",
            ["get", "kind_detail"],
            ["trunk", "primary"],
            palette.textSoft,
            palette.textMuted,
          ],
          "line-width": byZoom(9, 0.5, 17, 9),
          "line-opacity": 0.7,
        },
      },
      {
        id: "highways",
        type: "line",
        source: "basemap",
        "source-layer": "roads",
        filter: ["==", ["get", "kind"], "highway"],
        paint: {
          "line-color": palette.text,
          "line-width": byZoom(8, 0.8, 17, 11),
          "line-opacity": 0.75,
        },
      },
      label(palette, {
        id: "water-names",
        sourceLayer: "water",
        filter: [
          "all",
          ["has", "name"],
          ["in", ["get", "kind"], ["literal", ["water", "lake", "reservoir"]]],
        ],
        minzoom: 13,
        text: ["get", "name"],
        size: 11,
        colour: palette.textMuted,
      }),
      label(palette, {
        id: "river-names",
        sourceLayer: "water",
        filter: [
          "all",
          ["has", "name"],
          ["in", ["get", "kind"], ["literal", ["river", "stream", "canal"]]],
          ["!", ["in", ["get", "name"], ["literal", APIES]]],
        ],
        minzoom: 13,
        text: ["get", "name"],
        size: 11,
        colour: palette.textMuted,
        alongLine: true,
      }),
      label(palette, {
        id: "apies-name",
        sourceLayer: "water",
        filter: ["in", ["get", "name"], ["literal", APIES]],
        minzoom: 9,
        text: "Apies River",
        size: ["interpolate", ["linear"], ["zoom"], 10, 11, 15, 13],
        colour: palette.textMuted,
        alongLine: true,
      }),
      label(palette, {
        id: "park-names",
        sourceLayer: "pois",
        filter: [
          "all",
          ["in", ["get", "kind"], ["literal", GREEN_PLACES]],
          FROM_ITS_ZOOM,
          NOT_NAMED_ALREADY,
        ],
        minzoom: 13,
        text: ["get", "name"],
        size: 11,
        colour: palette.textMuted,
      }),
      label(palette, {
        id: "landmark-names",
        sourceLayer: "pois",
        filter: [
          "all",
          ["in", ["get", "kind"], ["literal", LANDMARKS]],
          NOT_NAMED_ALREADY,
        ],
        minzoom: 15,
        text: ["get", "name"],
        size: 11,
        colour: palette.textMuted,
      }),
      label(palette, {
        id: "street-names",
        sourceLayer: "roads",
        filter: [
          "all",
          ["has", "name"],
          ["in", ["get", "kind"], ["literal", ["minor_road", "other"]]],
        ],
        minzoom: 15,
        text: ["get", "name"],
        size: 11,
        colour: palette.textSoft,
        alongLine: true,
      }),
      label(palette, {
        id: "main-road-names",
        sourceLayer: "roads",
        filter: ["in", ["get", "kind"], ["literal", ["major_road", "highway"]]],
        minzoom: 12,
        text: ["coalesce", ["get", "name"], ["get", "ref"]],
        size: ["interpolate", ["linear"], ["zoom"], 12, 10, 17, 13],
        colour: palette.textSoft,
        alongLine: true,
      }),
      label(palette, {
        id: "suburb-names",
        sourceLayer: "places",
        filter: [
          "all",
          [
            "in",
            ["get", "kind"],
            ["literal", ["neighbourhood", "macrohood", "suburb"]],
          ],
          FROM_ITS_ZOOM,
          NOT_NAMED_ALREADY,
        ],
        minzoom: 11,
        text: ["get", "name"],
        size: ["interpolate", ["linear"], ["zoom"], 11, 10, 16, 13],
        colour: palette.textSoft,
        caps: true,
      }),
      label(palette, {
        id: "town-names",
        sourceLayer: "places",
        filter: ["all", ["==", ["get", "kind"], "locality"], FROM_ITS_ZOOM],
        minzoom: 8,
        text: ["get", "name"],
        size: ["interpolate", ["linear"], ["zoom"], 9, 12, 14, 17],
        colour: palette.text,
        strong: true,
      }),
      {
        id: "sightings-glow",
        type: "heatmap",
        source: "sightings",
        maxzoom: 15,
        paint: {
          "heatmap-radius": byZoom(9, 12, 14, 40),
          "heatmap-intensity": byZoom(9, 0.8, 14, 1.4),
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            withAlpha(palette.glow, 0),
            0.2,
            withAlpha(palette.glow, 0.25),
            0.6,
            withAlpha(palette.glow, 0.55),
            1,
            withAlpha(palette.glow, 0.8),
          ],
          "heatmap-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            12,
            1,
            15,
            0,
          ],
        },
      },
      {
        id: "sightings",
        type: "symbol",
        source: "sightings",
        minzoom: 11,
        layout: {
          "icon-image": RECORD_ICON,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 11, 0.45, 16, 1],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: {
          "icon-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0, 12, 1],
        },
      },
      {
        id: "area-names",
        type: "symbol",
        source: "places",
        minzoom: 9,
        filter: ["==", ["get", "kind"], "suburb"],
        layout: {
          "text-field": ["get", "name"],
          "text-font": [LABEL_FONTS.regular],
          "text-size": ["interpolate", ["linear"], ["zoom"], 10, 10, 15, 13],
          "text-letter-spacing": 0.12,
          "text-transform": "uppercase",
          "text-padding": 4,
        },
        paint: {
          "text-color": palette.textSoft,
          "text-halo-color": palette.surface,
          "text-halo-width": 1.6,
          "text-halo-blur": 0.4,
        },
      },
      {
        id: "place-marks",
        type: "circle",
        source: "places",
        minzoom: 9,
        filter: ["==", ["get", "kind"], "landmark"],
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            3.5,
            15,
            5,
          ],
          "circle-color": palette.text,
          "circle-stroke-color": palette.surface,
          "circle-stroke-width": 1.5,
        },
      },
      {
        id: "place-names",
        type: "symbol",
        source: "places",
        minzoom: 9,
        filter: ["==", ["get", "kind"], "landmark"],
        layout: {
          "text-field": ["get", "name"],
          "text-font": [LABEL_FONTS.strong],
          "text-size": ["interpolate", ["linear"], ["zoom"], 10, 12, 15, 15],
          "text-variable-anchor": ["top", "bottom", "right", "left"],
          "text-radial-offset": 0.7,
          "text-max-width": 10,
          "text-padding": 4,
        },
        paint: {
          "text-color": palette.text,
          "text-halo-color": palette.surface,
          "text-halo-width": 1.8,
          "text-halo-blur": 0.4,
        },
      },
    ],
  };
}
