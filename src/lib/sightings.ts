/**
One recorded jacaranda, trimmed from a GBIF occurrence: its GBIF key, the
dataset that published it, where and when, the licence, who holds the rights
and a link to the original record.
*/
export interface SightingRecord {
  id: number;
  dataset: string;
  lat: number;
  lon: number;
  year?: number;
  licence?: string;
  by?: string;
  link?: string;
}

/** A source of records, named and credited the way its publisher asks. */
export interface SightingSource {
  name: string;
  credit: string;
  url: string;
}

/** The datasets that hold most of the records, by GBIF dataset key. */
export const SOURCES: Record<string, SightingSource> = {
  "33d2957c-ae61-470a-b06e-b36bb3094f61": {
    name: "Tree planting occurrences",
    credit:
      "Richardson and Potgieter (2024), Centre for Invasion Biology, Stellenbosch University, published by SANBI",
    url: "https://www.gbif.org/dataset/33d2957c-ae61-470a-b06e-b36bb3094f61",
  },
  "50c9509d-22c7-4a22-a47d-8c48425ef4a7": {
    name: "iNaturalist",
    credit: "research-grade observations, each by its observer",
    url: "https://www.gbif.org/dataset/50c9509d-22c7-4a22-a47d-8c48425ef4a7",
  },
  "7a3679ef-5582-4aaa-81f0-8c2545cafc81": {
    name: "Pl@ntNet",
    credit: "automatically identified observations",
    url: "https://www.gbif.org/dataset/7a3679ef-5582-4aaa-81f0-8c2545cafc81",
  },
};

/** The same search on GBIF's own site, for anyone who wants every record. */
export const GBIF_SEARCH =
  "https://www.gbif.org/occurrence/search?taxon_key=3172499&decimal_latitude=-25.95,-25.55&decimal_longitude=27.95,28.45";

/** Where a record from any other dataset is counted. */
export const OTHER_SOURCE: SightingSource = {
  name: "Herbaria and other collections",
  credit: "specimens and samples from several institutions",
  url: GBIF_SEARCH,
};

/** The hosts whose record pages are linked from the map. */
const LINK_HOSTS = new Set(["www.inaturalist.org", "identify.plantnet.org"]);

/** The short names of the licences GBIF records carry. */
const LICENCES: Record<string, string> = {
  "http://creativecommons.org/licenses/by/4.0/legalcode": "CC BY 4.0",
  "http://creativecommons.org/licenses/by-nc/4.0/legalcode": "CC BY-NC 4.0",
  "http://creativecommons.org/publicdomain/zero/1.0/legalcode": "CC0 1.0",
};

/** Names the source of a record from its dataset key. */
export function sourceOf(dataset: string): SightingSource {
  return SOURCES[dataset] ?? OTHER_SOURCE;
}

/** The short name of a licence URL, or undefined for one it doesn't know. */
export function licenceName(url: string | undefined): string | undefined {
  return url ? LICENCES[url] : undefined;
}

/**
Keeps a record's link only when it is an https page on a host the map trusts,
so the map never links anywhere a record merely claims.
*/
export function safeLink(link: string | undefined): string | undefined {
  if (!link) return undefined;
  try {
    const url = new URL(link);
    return url.protocol === "https:" && LINK_HOSTS.has(url.hostname)
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

/** A sighting as a GeoJSON point with what the map shows about it. */
export interface SightingFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: {
    source: string;
    year?: number;
    by?: string;
    licence?: string;
    link?: string;
  };
}

/** The sightings as one GeoJSON feature collection, ready for the map. */
export function toFeatureCollection(records: readonly SightingRecord[]): {
  type: "FeatureCollection";
  features: SightingFeature[];
} {
  return {
    type: "FeatureCollection",
    features: records.map((record) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [record.lon, record.lat] },
      properties: {
        source: sourceOf(record.dataset).name,
        year: record.year,
        by: record.by,
        licence: licenceName(record.licence),
        link: safeLink(record.link),
      },
    })),
  };
}

/** How many records each source holds, the largest first. */
export function countBySource(
  records: readonly SightingRecord[]
): { source: SightingSource; count: number }[] {
  const counts = new Map<SightingSource, number>();
  for (const record of records) {
    const source = sourceOf(record.dataset);
    counts.set(source, (counts.get(source) ?? 0) + 1);
  }
  return [...counts]
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);
}

/** The first and last year the records span, ignoring undated ones. */
export function yearSpan(
  records: readonly SightingRecord[]
): [number, number] | undefined {
  const years = records.flatMap((record) =>
    record.year === undefined ? [] : [record.year]
  );
  return years.length ? [Math.min(...years), Math.max(...years)] : undefined;
}
