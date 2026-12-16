import { describe, expect, it } from "vitest";
import {
  BED_SLUGS,
  BEDS,
  getBeds,
  lastTended,
  STAGE_SLUGS,
  STAGES,
} from "./garden";

const post = (
  id: string,
  bed: (typeof BED_SLUGS)[number],
  pubDate: string,
  updatedDate?: string
) => ({
  id,
  data: {
    bed,
    pubDate: new Date(pubDate),
    updatedDate: updatedDate ? new Date(updatedDate) : undefined,
  },
});

describe("BEDS and STAGES", () => {
  it("name every bed and stage slug, in order", () => {
    expect(BEDS.map((bed) => bed.slug)).toEqual([...BED_SLUGS]);
    expect(STAGES.map((stage) => stage.slug)).toEqual([...STAGE_SLUGS]);
  });
});

describe("lastTended", () => {
  it("is the updated date when there is one", () => {
    expect(lastTended(post("a", "life", "2026-01-01", "2026-03-01"))).toEqual(
      new Date("2026-03-01")
    );
  });

  it("falls back to the planted date", () => {
    expect(lastTended(post("a", "life", "2026-01-01"))).toEqual(
      new Date("2026-01-01")
    );
  });
});

describe("getBeds", () => {
  it("groups posts into beds in bed order, most recently tended first, skipping empty beds", () => {
    const beds = getBeds([
      post("old-life", "life", "2026-01-01"),
      post("maps", "software", "2026-02-01"),
      post("tended-life", "life", "2025-01-01", "2026-06-01"),
      post("moon", "space", "2026-04-01"),
    ]);

    expect(beds.map((bed) => bed.slug)).toEqual(["software", "life", "space"]);
    expect(beds[1].name).toBe("Life");
    expect(beds[1].posts.map((p) => p.id)).toEqual(["tended-life", "old-life"]);
  });

  it("returns no beds for no posts", () => {
    expect(getBeds([])).toEqual([]);
  });
});
