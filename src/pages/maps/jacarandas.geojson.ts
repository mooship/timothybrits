import type { APIRoute } from "astro";
import snapshot from "../../data/jacarandas.json";
import { type SightingRecord, toFeatureCollection } from "../../lib/sightings";

/** The recorded jacaranda sightings, as the map and anyone else can load them. */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify(toFeatureCollection(snapshot.records as SightingRecord[])),
    { headers: { "Content-Type": "application/geo+json" } }
  );
