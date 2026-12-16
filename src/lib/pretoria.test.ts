import { describe, expect, it } from "vitest";
import {
  basemapNamesToHide,
  inView,
  labelBeside,
  PLACES,
  placesCollection,
  VIEW_BOUNDS,
} from "./pretoria";

describe("VIEW_BOUNDS", () => {
  it("lies inside the basemap and runs west to east, south to north", () => {
    const [west, south, east, north] = VIEW_BOUNDS;
    expect(west).toBeLessThan(east);
    expect(south).toBeLessThan(north);
    expect(west).toBeGreaterThanOrEqual(27.95);
    expect(east).toBeLessThanOrEqual(28.45);
  });
});

describe("PLACES", () => {
  it("names each place once, inside the opening view", () => {
    const names = PLACES.map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
    for (const place of PLACES) {
      expect(inView(place), place.name).toBe(true);
    }
  });

  it("marks the landmarks the map is known by", () => {
    const landmarks = PLACES.filter(({ kind }) => kind === "landmark");
    expect(landmarks.map(({ name }) => name)).toEqual([
      "Union Buildings",
      "Church Square",
      "Voortrekker Monument",
      "Loftus Versfeld",
      "University of Pretoria",
    ]);
  });
});

describe("inView", () => {
  it("keeps a point inside the opening view and drops one outside", () => {
    expect(inView({ lon: 28.2, lat: -25.75 })).toBe(true);
    expect(inView({ lon: 28.0, lat: -25.75 })).toBe(false);
    expect(inView({ lon: 28.2, lat: -25.6 })).toBe(false);
  });
});

describe("placesCollection", () => {
  it("gives every place as a GeoJSON point with its name and kind", () => {
    const collection = placesCollection();
    expect(collection.type).toBe("FeatureCollection");
    expect(collection.features).toHaveLength(PLACES.length);
    expect(collection.features[0]).toEqual({
      type: "Feature",
      geometry: { type: "Point", coordinates: [28.2125, -25.7406] },
      properties: { name: "Union Buildings", kind: "landmark" },
    });
  });
});

describe("basemapNamesToHide", () => {
  it("lists each place's own name and the basemap's names for it", () => {
    const names = basemapNamesToHide();
    expect(names).toContain("Hatfield");
    expect(names).toContain("Loftus Versfeld Stadium");
  });
});

describe("labelBeside", () => {
  const point: [number, number] = [100, 200];

  it("sets a name above, below, left or right of its mark", () => {
    expect(labelBeside(point, "above")).toEqual({
      x: 100,
      y: 184,
      anchor: "middle",
      baseline: "auto",
    });
    expect(labelBeside(point, "below")).toEqual({
      x: 100,
      y: 216,
      anchor: "middle",
      baseline: "hanging",
    });
    expect(labelBeside(point, "left")).toEqual({
      x: 84,
      y: 200,
      anchor: "end",
      baseline: "central",
    });
    expect(labelBeside(point, "right")).toEqual({
      x: 116,
      y: 200,
      anchor: "start",
      baseline: "central",
    });
  });

  it("centres an area's name on its point, moved by any nudge", () => {
    expect(labelBeside(point, "on")).toEqual({
      x: 100,
      y: 200,
      anchor: "middle",
      baseline: "central",
    });
    expect(labelBeside(point, "on", [20, -10])).toMatchObject({
      x: 120,
      y: 190,
    });
  });
});
