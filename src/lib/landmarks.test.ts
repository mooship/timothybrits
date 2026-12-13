import { describe, expect, it } from "vitest";
import {
  LANDMARK_ICONS,
  LANDMARKS,
  type Landmark,
  landmarkPoints,
  pageLandmarks,
  plateName,
} from "./landmarks";
import { CRATER, heightAt, ISLAND_DEPTH, SUMMIT } from "./terrain";

/*
The name plate's geometry, which the site's CSS repeats: the plate keeps its
pixel size as the map grows, so these tests hold the narrowest map each layout
is drawn at. Only the tests need it, so it lives here and not in the library.
*/

/**
How a landmark's name plate is drawn: the full plate (name and what it opens)
once the map is at least FULL_PLATE_WIDTH pixels wide, the short one below that.
*/
type PlateLayout = "compact" | "full";

const FULL_PLATE_WIDTH = 720;
/**
The narrowest map each layout is drawn at, in CSS pixels. Below the compact
width, Island.astro hides the plates and the list under the map does the linking.
*/
const NARROWEST: Record<PlateLayout, number> = {
  compact: 310,
  full: FULL_PLATE_WIDTH,
};
/** Half a pictogram's width and height, in island units. */
const MARK_RADIUS = 0.045;
/** Gap between a pictogram's edge and its plate, in CSS pixels. */
const PLATE_GAP = 4;

/** The shortest a plate may be on a phone, so it is a big enough target (WCAG 2.5.8). */
const MIN_PLATE_HEIGHT = 24;

/** A rough size for a name plate in CSS pixels, from its text. */
function plateSize(
  { name, label, short }: Pick<Landmark, "name" | "label" | "short">,
  layout: PlateLayout
): { width: number; height: number } {
  return layout === "full"
    ? {
        width: Math.max(name.length * 7.6, label.length * 7.4) + 20,
        height: 38,
      }
    : { width: short.length * 7.4 + 12, height: MIN_PLATE_HEIGHT };
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
The box a landmark's plate covers, in island units, at the narrowest map that
layout is drawn at. The plate keeps its pixel size as the map grows, so a plate
that fits there fits at every wider size.
*/
function plateBox(landmark: Landmark, layout: PlateLayout): Box {
  const units = 2 / NARROWEST[layout];
  const size = plateSize(landmark, layout);
  const width = size.width * units;
  const height = size.height * units;
  const gap = PLATE_GAP * units + MARK_RADIUS;
  const { x, y } = landmark;
  switch (landmark.side) {
    case "below":
      return {
        left: x - width / 2,
        right: x + width / 2,
        top: y + gap,
        bottom: y + gap + height,
      };
    case "above":
      return {
        left: x - width / 2,
        right: x + width / 2,
        top: y - gap - height,
        bottom: y - gap,
      };
    case "right":
      return {
        left: x + gap,
        right: x + gap + width,
        top: y - height / 2,
        bottom: y + height / 2,
      };
    case "left":
      return {
        left: x - gap - width,
        right: x - gap,
        top: y - height / 2,
        bottom: y + height / 2,
      };
  }
}

/** The square a landmark's pictogram covers, in island units. */
function markBox({ x, y }: Pick<Landmark, "x" | "y">): Box {
  return {
    left: x - MARK_RADIUS,
    right: x + MARK_RADIUS,
    top: y - MARK_RADIUS,
    bottom: y + MARK_RADIUS,
  };
}

/** The share of a box, sampled on a grid, that is above sea level: 0 to 1. */
function landShare(box: Box, steps = 8): number {
  let land = 0;
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const x = box.left + ((box.right - box.left) * i) / steps;
      const y = box.top + ((box.bottom - box.top) * j) / steps;
      if (heightAt(x, y) > 0) land++;
    }
  }
  return land / (steps + 1) ** 2;
}

function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

describe("landmarks", () => {
  it("have unique ids and addresses on this site", () => {
    const ids = LANDMARKS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { href } of LANDMARKS) expect(href).toMatch(/^\//);
  });
});

describe("landmarks on the map", () => {
  const layouts: PlateLayout[] = ["compact", "full"];
  const inside = (box: Box) =>
    box.left >= -1 &&
    box.right <= 1 &&
    box.top >= -ISLAND_DEPTH &&
    box.bottom <= ISLAND_DEPTH;

  it("sit wholly on land, pictogram and all", () => {
    for (const landmark of LANDMARKS) {
      expect(landShare(markBox(landmark)), landmark.id).toBe(1);
    }
  });

  it("keep their name plates on land at every map width", () => {
    for (const layout of layouts) {
      for (const landmark of LANDMARKS) {
        const box = plateBox(landmark, layout);
        expect(inside(box), `${landmark.id} ${layout}`).toBe(true);
        expect(
          landShare(box),
          `${landmark.id} ${layout}`
        ).toBeGreaterThanOrEqual(0.95);
      }
    }
  });

  it("never cover another landmark or another plate", () => {
    for (const layout of layouts) {
      LANDMARKS.forEach((landmark, index) => {
        const plate = plateBox(landmark, layout);
        LANDMARKS.forEach((other, otherIndex) => {
          if (otherIndex === index) return;
          expect(
            boxesOverlap(plate, markBox(other)),
            `${landmark.id} on ${other.id}`
          ).toBe(false);
          expect(
            boxesOverlap(plate, plateBox(other, layout)),
            `${landmark.id} and ${other.id}`
          ).toBe(false);
          expect(boxesOverlap(markBox(landmark), markBox(other))).toBe(false);
        });
      });
    }
  });

  it("keep the crater's floor clear of every plate and pictogram", () => {
    const crater = {
      left: SUMMIT[0] - CRATER.floorRadius,
      right: SUMMIT[0] + CRATER.floorRadius,
      top: SUMMIT[1] - CRATER.floorRadius,
      bottom: SUMMIT[1] + CRATER.floorRadius,
    };
    for (const layout of layouts) {
      for (const landmark of LANDMARKS) {
        expect(
          boxesOverlap(plateBox(landmark, layout), crater),
          `${landmark.id} ${layout}`
        ).toBe(false);
        expect(boxesOverlap(markBox(landmark), crater), landmark.id).toBe(
          false
        );
      }
    }
  });

  it("name a wide map's plate by its place and page", () => {
    expect(plateName(LANDMARKS[0] as Landmark)).toBe("The harbour, Work");
  });

  it("keep a phone's plate tall enough to tap", () => {
    for (const landmark of LANDMARKS) {
      expect(plateSize(landmark, "compact").height).toBe(MIN_PLATE_HEIGHT);
      expect(plateSize(landmark, "full").height).toBeGreaterThanOrEqual(24);
    }
  });

  it("place a plate on whichever side it is given", () => {
    const base = LANDMARKS[0] as Landmark;
    const at = (side: Landmark["side"]) =>
      plateBox({ ...base, side }, "compact");
    expect(at("below").top).toBeGreaterThan(base.y);
    expect(at("above").bottom).toBeLessThan(base.y);
    expect(at("right").left).toBeGreaterThan(base.x);
    expect(at("left").right).toBeLessThan(base.x);
    expect(landShare({ left: 0.95, right: 1, top: 0.6, bottom: 0.65 })).toBe(0);
  });
});

describe("landmarkPoints", () => {
  it("gives where each named landmark stands, in the order the landmarks are listed", () => {
    expect(landmarkPoints(["keep", "harbour"])).toEqual([
      [-0.7, 0.25],
      [0.73, 0.09],
    ]);
    expect(landmarkPoints([])).toEqual([]);
  });
});

describe("pageLandmarks", () => {
  it("finds the landmark for a page and the pages under it", () => {
    expect(pageLandmarks("/work").map((l) => l.id)).toEqual(["harbour"]);
    expect(pageLandmarks("/blog/some-post").map((l) => l.id)).toEqual([
      "library",
    ]);
    expect(pageLandmarks("/projects/").map((l) => l.id)).toEqual(["workshop"]);
  });

  it("finds every landmark on the shelf, ignoring their anchors", () => {
    expect(pageLandmarks("/shelf").map((l) => l.id)).toEqual([
      "ruins",
      "observatory",
      "house",
      "keep",
      "greenhouse",
    ]);
  });

  it("finds nothing for a page off the map", () => {
    expect(pageLandmarks("/uses")).toEqual([]);
    expect(pageLandmarks("/")).toEqual([]);
  });
});

describe("LANDMARK_ICONS", () => {
  it("has a pictogram for every landmark", () => {
    for (const landmark of LANDMARKS) {
      expect(LANDMARK_ICONS[landmark.icon].length).toBeGreaterThan(0);
    }
  });
});
