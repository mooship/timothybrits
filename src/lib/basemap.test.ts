import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decodeLayer, openArchive, readTiles } from "./basemap";
import { BASEMAP_BOUNDS, BASEMAP_MAX_ZOOM } from "./tiles";

const bytes = readFileSync(join(__dirname, "../data/pretoria.pmtiles"));

describe("readTiles", () => {
  it("reads every tile of the Pretoria basemap, decompressed", async () => {
    const tiles = await readTiles(
      openArchive(bytes),
      BASEMAP_BOUNDS,
      BASEMAP_MAX_ZOOM
    );
    expect(tiles).toHaveLength(682);
    expect(tiles[0]?.tile).toEqual({ z: 0, x: 0, y: 0 });
    // A vector tile is a protocol buffer, not a gzip stream.
    expect(tiles[0]?.data[0]).not.toBe(0x1f);
  });

  it("skips tiles the archive does not hold", async () => {
    const tiles = await readTiles(openArchive(bytes), [-80, 60, -79, 61], 3);
    expect(tiles.map(({ tile }) => tile.z)).toEqual([0]);
  });
});

describe("decodeLayer", () => {
  it("decodes a layer's features, optionally only some kinds", async () => {
    const [tile] = await readTiles(openArchive(bytes), BASEMAP_BOUNDS, 0);
    const data = tile?.data ?? new Uint8Array();
    const earth = decodeLayer(data, "earth");
    expect(earth.length).toBeGreaterThan(0);
    expect(earth[0]?.extent).toBe(4096);
    expect(earth[0]?.lines[0]?.[0]).toHaveProperty("x");
    expect(decodeLayer(data, "earth", new Set(["nothing"]))).toEqual([]);
  });

  it("keeps a road's reference number", async () => {
    const tiles = await readTiles(openArchive(bytes), BASEMAP_BOUNDS, 11);
    const refs = tiles
      .filter(({ tile }) => tile.z === 11)
      .flatMap(({ data }) => decodeLayer(data, "roads", new Set(["highway"])))
      .map(({ ref }) => ref);
    expect(refs).toContain("N1");
    expect(refs).toContain("");
  });

  it("gives nothing for a layer the tile lacks", async () => {
    const [tile] = await readTiles(openArchive(bytes), BASEMAP_BOUNDS, 0);
    expect(
      decodeLayer(tile?.data ?? new Uint8Array(), "no-such-layer")
    ).toEqual([]);
  });
});
