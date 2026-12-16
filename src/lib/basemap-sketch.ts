import { decodeLayer, type StoredTile } from "./basemap";
import { type Frame, gridToWorld, type PathOptions, pathData } from "./sketch";
import { toWorld } from "./tiles";

/** Which features of a basemap layer to draw. */
export interface LayerQuery {
  layer: string;
  /** Only these kinds, such as `highway`. */
  kinds?: ReadonlySet<string>;
  /** Only these finer kinds, such as `motorway`. */
  details?: ReadonlySet<string>;
}

/** Whether a line has any point on the sheet, give or take a margin. */
function touches(line: readonly [number, number][], sheet: Frame): boolean {
  const margin = sheet.width / 10;
  return line.some(
    ([x, y]) =>
      x >= -margin &&
      x <= sheet.width + margin &&
      y >= -margin &&
      y <= sheet.height + margin
  );
}

/**
Draws one layer of the tiles at zoom `z` as SVG path data on `sheet`, for a
hand-drawn map that needs no script.
*/
export function sketchPath(
  tiles: readonly StoredTile[],
  z: number,
  query: LayerQuery,
  sheet: Frame,
  options: PathOptions = {}
): string {
  const lines: [number, number][][] = [];
  for (const { tile, data } of tiles) {
    if (tile.z !== z) continue;
    for (const feature of decodeLayer(data, query.layer, query.kinds)) {
      if (query.details && !query.details.has(feature.detail)) continue;
      for (const line of feature.lines) {
        const placed = line.map((point) =>
          sheet.place(gridToWorld(tile, feature.extent, point))
        );
        if (touches(placed, sheet)) lines.push(placed);
      }
    }
  }
  return pathData(lines, options);
}

/** A place name and where it sits on the sheet. */
export interface PlaceLabel {
  name: string;
  x: number;
  y: number;
}

/**
Finds each named place in the tiles' `places` layer at zoom `z`, in the order
asked, and leaves out any it cannot find.
*/
export function placeLabels(
  tiles: readonly StoredTile[],
  z: number,
  names: readonly string[],
  sheet: Frame
): PlaceLabel[] {
  const found = new Map<string, PlaceLabel>();
  for (const { tile, data } of tiles) {
    if (tile.z !== z) continue;
    for (const feature of decodeLayer(data, "places")) {
      const point = feature.lines[0]?.[0];
      if (!point || found.has(feature.name)) continue;
      const [x, y] = sheet.place(gridToWorld(tile, feature.extent, point));
      found.set(feature.name, { name: feature.name, x, y });
    }
  }
  return names.flatMap((name) => found.get(name) ?? []);
}

/**
Finds a spot for each road number asked for, such as `N1`, in the tiles' roads
at zoom `z`: the point on that road farthest from the middle of the sheet but
still well inside it, so the marks sit out where the roads lead away and not
on the busy centre. Leaves out a road it cannot find.
*/
export function placeRoadMarks(
  tiles: readonly StoredTile[],
  z: number,
  refs: readonly string[],
  sheet: Frame
): PlaceLabel[] {
  const inset = 0.08;
  const [left, right] = [sheet.width * inset, sheet.width * (1 - inset)];
  const [top, bottom] = [sheet.height * inset, sheet.height * (1 - inset)];
  const best = new Map<string, { mark: PlaceLabel; reach: number }>();
  for (const { tile, data } of tiles) {
    if (tile.z !== z) continue;
    for (const feature of decodeLayer(data, "roads")) {
      const numbers = feature.ref.split(";");
      for (const ref of refs.filter((wanted) => numbers.includes(wanted))) {
        for (const point of feature.lines.flat()) {
          const [x, y] = sheet.place(gridToWorld(tile, feature.extent, point));
          if (x < left || x > right || y < top || y > bottom) continue;
          const reach = Math.hypot(x - sheet.width / 2, y - sheet.height / 2);
          if (reach > (best.get(ref)?.reach ?? -1)) {
            best.set(ref, { mark: { name: ref, x, y }, reach });
          }
        }
      }
    }
  }
  return refs.flatMap((ref) => best.get(ref)?.mark ?? []);
}

/** Places points given in longitude and latitude, to one decimal. */
export function placePoints(
  points: readonly { lon: number; lat: number }[],
  sheet: Frame
): [number, number][] {
  return points.map(({ lon, lat }) => {
    const [x, y] = sheet.place(toWorld(lon, lat));
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  });
}
