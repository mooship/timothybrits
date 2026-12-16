import { describe, expect, it } from "vitest";
import snapshot from "../data/jacarandas.json";
import {
  countBySource,
  licenceName,
  OTHER_SOURCE,
  type SightingRecord,
  SOURCES,
  safeLink,
  sourceOf,
  toFeatureCollection,
  yearSpan,
} from "./sightings";

const INAT = "50c9509d-22c7-4a22-a47d-8c48425ef4a7";
const PLANTING = "33d2957c-ae61-470a-b06e-b36bb3094f61";

const records: SightingRecord[] = [
  {
    id: 1,
    dataset: INAT,
    lat: -25.75,
    lon: 28.2,
    year: 2022,
    licence: "http://creativecommons.org/licenses/by-nc/4.0/legalcode",
    by: "bosmuis",
    link: "https://www.inaturalist.org/observations/1",
  },
  { id: 2, dataset: PLANTING, lat: -25.7, lon: 28.25, year: 2019 },
  { id: 3, dataset: INAT, lat: -25.8, lon: 28.1 },
  { id: 4, dataset: "unknown-dataset", lat: -25.6, lon: 28.3, year: 2026 },
];

describe("sourceOf", () => {
  it("names a known dataset", () => {
    expect(sourceOf(INAT).name).toBe("iNaturalist");
  });

  it("counts any other dataset under herbaria and other collections", () => {
    expect(sourceOf("unknown-dataset")).toBe(OTHER_SOURCE);
  });
});

describe("licenceName", () => {
  it("shortens a licence GBIF uses", () => {
    expect(
      licenceName("http://creativecommons.org/publicdomain/zero/1.0/legalcode")
    ).toBe("CC0 1.0");
  });

  it("gives nothing for a missing or unknown licence", () => {
    expect(licenceName(undefined)).toBeUndefined();
    expect(licenceName("https://example.com/licence")).toBeUndefined();
  });
});

describe("safeLink", () => {
  it("keeps an https record page on a trusted host", () => {
    expect(safeLink("https://www.inaturalist.org/observations/5")).toBe(
      "https://www.inaturalist.org/observations/5"
    );
  });

  it("drops plain http, other hosts, junk and nothing", () => {
    expect(
      safeLink("http://www.inaturalist.org/observations/5")
    ).toBeUndefined();
    expect(
      safeLink("https://www.ebi.ac.uk/ena/browser/view/X")
    ).toBeUndefined();
    expect(safeLink("not a url")).toBeUndefined();
    expect(safeLink(undefined)).toBeUndefined();
  });
});

describe("toFeatureCollection", () => {
  it("turns each record into a point with what the map shows", () => {
    const collection = toFeatureCollection(records);
    expect(collection.type).toBe("FeatureCollection");
    expect(collection.features).toHaveLength(4);
    expect(collection.features[0]).toEqual({
      type: "Feature",
      geometry: { type: "Point", coordinates: [28.2, -25.75] },
      properties: {
        source: "iNaturalist",
        year: 2022,
        by: "bosmuis",
        licence: "CC BY-NC 4.0",
        link: "https://www.inaturalist.org/observations/1",
      },
    });
    expect(collection.features[3]?.properties.source).toBe(OTHER_SOURCE.name);
  });
});

describe("countBySource", () => {
  it("counts the records of each source, the largest first", () => {
    expect(countBySource(records)).toEqual([
      { source: SOURCES[INAT], count: 2 },
      { source: SOURCES[PLANTING], count: 1 },
      { source: OTHER_SOURCE, count: 1 },
    ]);
  });
});

describe("yearSpan", () => {
  it("spans the dated records", () => {
    expect(yearSpan(records)).toEqual([2019, 2026]);
  });

  it("gives nothing when no record has a year", () => {
    expect(
      yearSpan([{ id: 9, dataset: INAT, lat: 0, lon: 0 }])
    ).toBeUndefined();
  });
});

describe("the committed snapshot", () => {
  it("holds 250 records inside the Pretoria box, each with a known licence", () => {
    const all = snapshot.records as SightingRecord[];
    expect(all).toHaveLength(250);
    for (const record of all) {
      expect(record.lat).toBeGreaterThanOrEqual(-25.95);
      expect(record.lat).toBeLessThanOrEqual(-25.55);
      expect(record.lon).toBeGreaterThanOrEqual(27.95);
      expect(record.lon).toBeLessThanOrEqual(28.45);
      expect(licenceName(record.licence)).toBeDefined();
    }
  });
});
