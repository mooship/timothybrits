import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { openArchive, readTiles, type StoredTile } from "./basemap";
import {
  placeLabels,
  placePoints,
  placeRoadMarks,
  sketchPath,
} from "./basemap-sketch";
import { frame } from "./sketch";
import { BASEMAP_BOUNDS } from "./tiles";

const sheet = frame(BASEMAP_BOUNDS, 1000);
let tiles: StoredTile[] = [];

beforeAll(async () => {
  const bytes = readFileSync(join(__dirname, "../data/pretoria.pmtiles"));
  tiles = await readTiles(openArchive(bytes), BASEMAP_BOUNDS, 12);
});

describe("sketchPath", () => {
  it("draws one layer of one zoom level as path data", () => {
    const water = sketchPath(tiles, 11, { layer: "water" }, sheet, {
      closed: true,
    });
    expect(water).toMatch(/^M\d/);
    expect(water).toContain("Z");
  });

  it("keeps only the kinds and finer kinds asked for", () => {
    const all = sketchPath(tiles, 11, { layer: "roads" }, sheet);
    const highways = sketchPath(
      tiles,
      11,
      { layer: "roads", kinds: new Set(["highway"]) },
      sheet
    );
    const motorways = sketchPath(
      tiles,
      11,
      {
        layer: "roads",
        kinds: new Set(["highway"]),
        details: new Set(["motorway"]),
      },
      sheet
    );
    expect(highways.length).toBeGreaterThan(0);
    expect(highways.length).toBeLessThan(all.length);
    expect(motorways.length).toBeGreaterThan(0);
    expect(motorways.length).toBeLessThanOrEqual(highways.length);
  });

  it("leaves out lines that fall wholly outside the sheet", () => {
    const inside = sketchPath(tiles, 11, { layer: "roads" }, sheet);
    const numbers = inside.match(/-?\d+/g)?.map(Number) ?? [];
    // Lines that cross the edge keep their outside points, but nothing that
    // stays outside is drawn, so no point is far off the sheet.
    expect(Math.min(...numbers)).toBeGreaterThan(-1100);
    expect(Math.max(...numbers)).toBeLessThan(2100);
  });

  it("draws nothing for a zoom level it has no tiles for", () => {
    expect(sketchPath(tiles, 13, { layer: "water" }, sheet)).toBe("");
  });
});

describe("placeLabels", () => {
  it("places the named places on the sheet, in the order asked", () => {
    const labels = placeLabels(tiles, 12, ["Hatfield", "Brooklyn"], sheet);
    expect(labels.map(({ name }) => name)).toEqual(["Hatfield", "Brooklyn"]);
    for (const { x, y } of labels) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(sheet.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(sheet.height);
    }
  });

  it("skips a name the tiles do not hold", () => {
    expect(placeLabels(tiles, 12, ["Atlantis"], sheet)).toEqual([]);
  });
});

describe("placeRoadMarks", () => {
  it("marks each road asked for once, well inside the sheet", () => {
    const marks = placeRoadMarks(tiles, 11, ["N14", "N1", "N4"], sheet);
    expect(marks.map(({ name }) => name)).toEqual(["N14", "N1", "N4"]);
    for (const { x, y } of marks) {
      expect(x).toBeGreaterThanOrEqual(sheet.width * 0.08);
      expect(x).toBeLessThanOrEqual(sheet.width * 0.92);
      expect(y).toBeGreaterThanOrEqual(sheet.height * 0.08);
      expect(y).toBeLessThanOrEqual(sheet.height * 0.92);
    }
  });

  it("marks a road out towards the edge, clear of the busy centre", () => {
    for (const { x, y } of placeRoadMarks(tiles, 11, ["N4"], sheet)) {
      const fromCentre = Math.hypot(x - sheet.width / 2, y - sheet.height / 2);
      expect(fromCentre).toBeGreaterThan(sheet.height / 4);
    }
  });

  it("skips a road the tiles do not hold", () => {
    expect(placeRoadMarks(tiles, 11, ["N99"], sheet)).toEqual([]);
  });
});

describe("placePoints", () => {
  it("places points by longitude and latitude, to one decimal", () => {
    expect(placePoints([{ lon: 27.95, lat: -25.55 }], sheet)).toEqual([[0, 0]]);
    const [[x, y]] = placePoints([{ lon: 28.2, lat: -25.75 }], sheet) as [
      [number, number],
    ];
    expect(x).toBeCloseTo(500, -1);
    expect(y * 10).toBe(Math.round(y * 10));
  });
});
