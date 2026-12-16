import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";
import {
  BASEMAP_BOUNDS,
  BASEMAP_MAX_ZOOM,
  type Bounds,
  TILE_TEMPLATE,
} from "./tiles";

/** The colours the map draws with, read from the site's tokens. */
export interface Palette {
  paper: string;
  paperDeep: string;
  inkSoft: string;
  muted: string;
  hairline: string;
  sea: string;
  seaLine: string;
  glow: string;
  pin: string;
}

/** The custom property behind each colour, so a restyle restyles the map. */
export const PALETTE_TOKENS: Record<keyof Palette, `--${string}`> = {
  paper: "--paper",
  paperDeep: "--paper-deep",
  inkSoft: "--ink-soft",
  muted: "--muted",
  hairline: "--hairline",
  sea: "--sea",
  seaLine: "--sea-line",
  glow: "--accent-tint",
  pin: "--pin",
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

/** The map's credits: the basemap's and the records'. */
export const ATTRIBUTION = {
  basemap:
    '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>',
  sightings: '<a href="https://www.gbif.org">GBIF.org</a>',
};

/**
The jacaranda map's style: a quiet paper basemap with no labels, so it needs
no font files, and the records on top, a soft glow when zoomed out that
opens into a marker for each record close in. `origin` makes the tile and data addresses
absolute, since MapLibre fetches them from a worker.
*/
export function mapStyle(
  palette: Palette,
  origin: string,
  bounds: Bounds = BASEMAP_BOUNDS
): StyleSpecification {
  return {
    version: 8,
    sources: {
      basemap: {
        type: "vector",
        tiles: [`${origin}${TILE_TEMPLATE}`],
        minzoom: 0,
        maxzoom: BASEMAP_MAX_ZOOM,
        bounds: [...bounds],
        attribution: ATTRIBUTION.basemap,
      },
      sightings: {
        type: "geojson",
        data: `${origin}${SIGHTINGS_PATH}`,
        attribution: ATTRIBUTION.sightings,
      },
    },
    layers: [
      {
        id: "paper",
        type: "background",
        paint: { "background-color": palette.paper },
      },
      {
        id: "open-land",
        type: "fill",
        source: "basemap",
        "source-layer": "landuse",
        filter: ["in", ["get", "kind"], ["literal", OPEN_LAND]],
        paint: { "fill-color": palette.paperDeep },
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
        id: "buildings",
        type: "fill",
        source: "basemap",
        "source-layer": "buildings",
        minzoom: 14,
        paint: { "fill-color": palette.paperDeep },
      },
      {
        id: "minor-roads",
        type: "line",
        source: "basemap",
        "source-layer": "roads",
        minzoom: 12,
        filter: ["==", ["get", "kind"], "minor_road"],
        paint: {
          "line-color": palette.hairline,
          "line-width": byZoom(12, 0.4, 16, 2.5),
        },
      },
      {
        id: "major-roads",
        type: "line",
        source: "basemap",
        "source-layer": "roads",
        filter: ["==", ["get", "kind"], "major_road"],
        paint: {
          "line-color": palette.muted,
          "line-width": byZoom(9, 0.3, 16, 3),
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
          "line-color": palette.inkSoft,
          "line-width": byZoom(8, 0.6, 16, 4),
          "line-opacity": 0.8,
        },
      },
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
    ],
  };
}
