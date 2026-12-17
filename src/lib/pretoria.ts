import type { Bounds } from "./tiles";

/**
What the jacaranda map opens on: the city centre and the eastern suburbs,
where most of the records are.
*/
export const VIEW_BOUNDS: Bounds = [28.12, -25.84, 28.36, -25.69];

/** The drawing's width in its own units; its height follows the bounds. */
export const SHEET_WIDTH = 1000;

/** Where the drawing sets a place's name: beside its mark, or on an area. */
export type Side = "above" | "below" | "left" | "right" | "on";

/** A place the map names from its first view. */
export interface Place {
  name: string;
  kind: "landmark" | "suburb";
  lon: number;
  lat: number;
  side: Side;
  /** Moves the drawing's name off a neighbour's, in drawing units. */
  nudge?: readonly [number, number];
  /** The basemap's own names for it, hidden so it is not named twice. */
  aliases?: readonly string[];
}

/**
The landmarks and suburbs named from the first view. The positions are the
basemap's own, from OpenStreetMap, so the names sit where its roads say.
*/
export const PLACES: readonly Place[] = [
  {
    name: "Union Buildings",
    kind: "landmark",
    lon: 28.2125,
    lat: -25.7406,
    side: "above",
  },
  {
    name: "Church Square",
    kind: "landmark",
    lon: 28.1881,
    lat: -25.7465,
    side: "left",
  },
  {
    name: "Voortrekker Monument",
    kind: "landmark",
    lon: 28.1758,
    lat: -25.7764,
    side: "below",
  },
  {
    name: "Loftus Versfeld",
    kind: "landmark",
    lon: 28.2229,
    lat: -25.7532,
    side: "left",
    aliases: ["Loftus Versfeld Stadium"],
  },
  {
    name: "University of Pretoria",
    kind: "landmark",
    lon: 28.2309,
    lat: -25.7543,
    side: "right",
  },
  { name: "Arcadia", kind: "suburb", lon: 28.2102, lat: -25.7456, side: "on" },
  {
    name: "Sunnyside",
    kind: "suburb",
    lon: 28.2122,
    lat: -25.7575,
    side: "on",
  },
  {
    name: "Hatfield",
    kind: "suburb",
    lon: 28.2431,
    lat: -25.7508,
    side: "on",
    nudge: [0, -20],
  },
  {
    name: "Queenswood",
    kind: "suburb",
    lon: 28.2476,
    lat: -25.7323,
    side: "on",
    nudge: [20, 0],
  },
  {
    name: "Brooklyn",
    kind: "suburb",
    lon: 28.2397,
    lat: -25.7656,
    side: "on",
  },
  {
    name: "Groenkloof",
    kind: "suburb",
    lon: 28.2183,
    lat: -25.7753,
    side: "on",
  },
  {
    name: "Waterkloof",
    kind: "suburb",
    lon: 28.2383,
    lat: -25.7792,
    side: "on",
    nudge: [30, 10],
  },
  { name: "Menlyn", kind: "suburb", lon: 28.2756, lat: -25.7842, side: "on" },
];

/** Whether a point lies in the opening view. */
export function inView({ lon, lat }: { lon: number; lat: number }): boolean {
  const [west, south, east, north] = VIEW_BOUNDS;
  return lon >= west && lon <= east && lat >= south && lat <= north;
}

/** The places as GeoJSON points, for the live map to name. */
export function placesCollection() {
  return {
    type: "FeatureCollection" as const,
    features: PLACES.map(({ name, kind, lon, lat }) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [lon, lat] },
      properties: { name, kind },
    })),
  };
}

/** Every basemap name the places stand for, so its labels can skip them. */
export function basemapNamesToHide(): string[] {
  return PLACES.flatMap(({ name, aliases = [] }) => [name, ...aliases]);
}

/** Where a name is set in the drawing, and how its text lines up there. */
export interface LabelSpot {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  baseline: "auto" | "hanging" | "central";
}

/** The space between a landmark's mark and its name, in drawing units. */
const GAP = 16;

/** Sets a name beside the drawing point `[x, y]`, on the given side. */
export function labelBeside(
  [x, y]: readonly [number, number],
  side: Side,
  [dx, dy]: readonly [number, number] = [0, 0]
): LabelSpot {
  const spots: Record<Side, LabelSpot> = {
    above: { x, y: y - GAP, anchor: "middle", baseline: "auto" },
    below: { x, y: y + GAP, anchor: "middle", baseline: "hanging" },
    left: { x: x - GAP, y, anchor: "end", baseline: "central" },
    right: { x: x + GAP, y, anchor: "start", baseline: "central" },
    on: { x, y, anchor: "middle", baseline: "central" },
  };
  const spot = spots[side];
  return { ...spot, x: spot.x + dx, y: spot.y + dy };
}
