import { describe, expect, it } from "vitest";
import { heightAt, LANDMARKS, terraceAt } from "./island";
import {
  BOAT_ROUTE,
  boatAt,
  daylight,
  footprint,
  occluded,
  placeLabels,
  sunDirection,
} from "./island-life";

const degrees = (radians: number) => (radians * 180) / Math.PI;
/** A time in Pretoria (UTC+2) on a given day, as a Date. */
const pretoria = (iso: string) => new Date(`${iso}+02:00`);

describe("footprint", () => {
  it("is one terrace on flat ground", () => {
    expect(footprint(5, 5, 0.05)).toEqual({ low: 0, high: 0 });
  });

  it("finds the lowest and highest terrace a building would stand on", () => {
    for (const landmark of LANDMARKS) {
      const { low, high } = footprint(landmark.x, landmark.y, 0.05);
      const centre = terraceAt(heightAt(landmark.x, landmark.y));
      expect(low).toBeLessThanOrEqual(centre);
      expect(high).toBeGreaterThanOrEqual(centre);
    }
  });

  it("sees a terrace edge under a building that straddles it", () => {
    const library = LANDMARKS.find((l) => l.id === "library");
    if (!library) throw new Error("The map has no library");
    const { low, high } = footprint(library.x, library.y, 0.05);
    expect(high).toBeGreaterThan(low);
  });
});

describe("occluded", () => {
  const hill = (x: number, z: number) =>
    Math.abs(x) < 0.1 && Math.abs(z) < 0.1 ? 1 : 0;

  it("is false with nothing between the eye and the target", () => {
    expect(occluded([0, 2, 2], [0.5, 0.1, -0.5], () => 0)).toBe(false);
  });

  it("is true when a hill stands between them", () => {
    expect(occluded([0, 0.3, 1], [0, 0.3, -1], hill)).toBe(true);
  });

  it("ignores the ground right at the target, which the target stands on", () => {
    expect(occluded([0, 2, 2], [0, 1, 0], hill)).toBe(false);
  });

  it("can look over the hill from high enough", () => {
    expect(occluded([0, 5, 1], [0, 0.3, -1], hill)).toBe(false);
  });
});

describe("placeLabels", () => {
  const roomy = { width: 1000, height: 1000, margin: 4 };
  type Label = { x: number; y: number; width: number; height: number };
  const boxes = (
    labels: Label[],
    stalk: number,
    places: ReturnType<typeof placeLabels>
  ) =>
    labels.map((label, i) => {
      const { lift, shift, below } = places[i] as (typeof places)[number];
      const left = label.x - label.width / 2 + shift;
      const top = below
        ? label.y + stalk + lift
        : label.y - stalk - lift - label.height;
      return {
        left,
        right: left + label.width,
        top,
        bottom: top + label.height,
      };
    });

  it("leaves labels that do not overlap where they are", () => {
    expect(
      placeLabels(
        [
          { x: 100, y: 100, width: 60, height: 20 },
          { x: 300, y: 100, width: 60, height: 20 },
        ],
        12,
        4,
        roomy
      )
    ).toEqual([
      { lift: 0, shift: 0, below: false },
      { lift: 0, shift: 0, below: false },
    ]);
  });

  it("lifts the farther of two overlapping labels clear of the nearer", () => {
    const places = placeLabels(
      [
        { x: 100, y: 90, width: 80, height: 20 },
        { x: 120, y: 100, width: 80, height: 20 },
      ],
      0,
      4,
      roomy
    );
    expect(places[1]).toEqual({ lift: 0, shift: 0, below: false });
    expect(places[0]).toEqual({ lift: 14, shift: 0, below: false });
  });

  it("stacks three in a row without any of them touching", () => {
    const labels = [0, 1, 2].map((i) => ({
      x: 200 + i * 5,
      y: 200 - i,
      width: 90,
      height: 22,
    }));
    const placed = boxes(labels, 12, placeLabels(labels, 12, 4, roomy));
    for (let a = 0; a < placed.length; a++) {
      for (let b = a + 1; b < placed.length; b++) {
        const one = placed[a] as (typeof placed)[number];
        const two = placed[b] as (typeof placed)[number];
        const apart = one.bottom + 4 <= two.top || two.bottom + 4 <= one.top;
        expect(apart).toBe(true);
      }
    }
  });

  it("slides a label in from either side of the frame", () => {
    const frame = { width: 200, height: 200, margin: 4 };
    const [left, right] = placeLabels(
      [
        { x: 10, y: 100, width: 60, height: 20 },
        { x: 195, y: 160, width: 60, height: 20 },
      ],
      12,
      4,
      frame
    );
    expect(left?.shift).toBe(24);
    expect(right?.shift).toBe(-29);
  });

  it("hangs a label below its landmark when there is no room above", () => {
    expect(
      placeLabels([{ x: 100, y: 20, width: 60, height: 20 }], 12, 4, roomy)
    ).toEqual([{ lift: 0, shift: 0, below: true }]);
  });

  it("hangs a label below when stacking would push it off the top", () => {
    const labels = [
      { x: 100, y: 40, width: 80, height: 20 },
      { x: 110, y: 41, width: 80, height: 20 },
    ];
    const places = placeLabels(labels, 12, 4, roomy);
    expect(places[1]).toEqual({ lift: 0, shift: 0, below: false });
    expect(places[0]).toEqual({ lift: 0, shift: 0, below: true });
  });

  it("keeps every label in a crowded frame inside it", () => {
    const frame = { width: 160, height: 90, margin: 4 };
    const labels = [0, 1, 2, 3, 4, 5].map((i) => ({
      x: 20 + i * 24,
      y: 10 + ((i * 37) % 80),
      width: 70,
      height: 22,
    }));
    for (const box of boxes(labels, 12, placeLabels(labels, 12, 4, frame))) {
      expect(box.left).toBeGreaterThanOrEqual(4);
      expect(box.right).toBeLessThanOrEqual(156);
      expect(box.top).toBeGreaterThanOrEqual(4);
      expect(box.bottom).toBeLessThanOrEqual(86);
    }
  });

  it("pins a label wider than the frame to its left margin", () => {
    const [place] = placeLabels(
      [{ x: 50, y: 80, width: 120, height: 20 }],
      12,
      4,
      { width: 100, height: 100, margin: 4 }
    );
    expect(place?.shift).toBe(14);
  });

  it("leaves a label whose landmark is off the frame alone", () => {
    expect(
      placeLabels([{ x: -50, y: 100, width: 60, height: 20 }], 12, 4, roomy)
    ).toEqual([{ lift: 0, shift: 0, below: false }]);
  });

  it("returns nothing for no labels", () => {
    expect(placeLabels([], 12, 4, roomy)).toEqual([]);
  });
});

describe("boatAt", () => {
  it("sails a closed loop", () => {
    const start = boatAt(0);
    const end = boatAt(1);
    expect(end.x).toBeCloseTo(start.x, 10);
    expect(end.z).toBeCloseTo(start.z, 10);
  });

  it("stays in open water and on the board the whole way round", () => {
    for (let i = 0; i < 400; i++) {
      const { x, z } = boatAt(i / 400);
      expect(heightAt(x, z)).toBeLessThan(-0.04);
      expect(Math.abs(x)).toBeLessThan(1);
      expect(Math.abs(z)).toBeLessThan(0.7);
    }
  });

  it("points its bow the way it is sailing", () => {
    for (const t of [0.1, 0.35, 0.6, 0.85]) {
      const here = boatAt(t);
      const next = boatAt(t + 0.001);
      const course = Math.atan2(-(next.z - here.z), next.x - here.x);
      const off = Math.atan2(
        Math.sin(here.heading - course),
        Math.cos(here.heading - course)
      );
      expect(Math.abs(off)).toBeLessThan(0.05);
    }
  });

  it("wraps any number of turns", () => {
    expect(boatAt(2.25).x).toBeCloseTo(boatAt(0.25).x, 10);
    expect(boatAt(-0.75).z).toBeCloseTo(boatAt(0.25).z, 10);
  });

  it("takes minutes to go round", () => {
    expect(BOAT_ROUTE.lapSeconds).toBeGreaterThanOrEqual(120);
  });
});

describe("daylight", () => {
  it("puts the sun nearly overhead at noon in midsummer", () => {
    const noon = daylight(pretoria("2026-12-21T12:10"));
    expect(degrees(noon.elevation)).toBeGreaterThan(80);
    expect(noon.strength).toBe(1);
    expect(noon.warmth).toBe(0);
  });

  it("is night at midnight, with no sun", () => {
    const midnight = daylight(pretoria("2026-12-21T00:00"));
    expect(midnight.elevation).toBeLessThan(0);
    expect(midnight.strength).toBe(0);
  });

  it("gives a 5 AM visitor in December a low, warm dawn in the east", () => {
    const dawn = daylight(pretoria("2026-12-13T05:20"));
    expect(degrees(dawn.elevation)).toBeGreaterThan(-6);
    expect(degrees(dawn.elevation)).toBeLessThan(10);
    expect(dawn.strength).toBeGreaterThan(0);
    expect(dawn.strength).toBeLessThan(1);
    expect(dawn.warmth).toBeGreaterThan(0.5);
    expect(degrees(dawn.azimuth)).toBeGreaterThan(60);
    expect(degrees(dawn.azimuth)).toBeLessThan(130);
  });

  it("sets in the west", () => {
    const dusk = daylight(pretoria("2026-06-21T17:20"));
    expect(degrees(dusk.azimuth)).toBeGreaterThan(230);
    expect(degrees(dusk.azimuth)).toBeLessThan(310);
  });

  it("keeps the winter noon sun in the north and lower than in summer", () => {
    const winter = daylight(pretoria("2026-06-21T12:10"));
    const summer = daylight(pretoria("2026-12-21T12:10"));
    expect(winter.elevation).toBeLessThan(summer.elevation);
    const north = Math.cos(winter.azimuth);
    expect(north).toBeGreaterThan(0.9);
  });

  it("does not care which time zone the visitor's device is set to", () => {
    const instant = pretoria("2026-12-13T09:00");
    const same = new Date(instant.getTime());
    expect(daylight(same)).toEqual(daylight(instant));
  });
});

describe("sunDirection", () => {
  it("points straight up for a sun overhead", () => {
    const [x, y, z] = sunDirection(Math.PI / 2, 0);
    expect(x).toBeCloseTo(0, 10);
    expect(y).toBeCloseTo(1, 10);
    expect(z).toBeCloseTo(0, 10);
  });

  it("puts north at the back of the map and east on the right", () => {
    const north = sunDirection(0, 0);
    expect(north[2]).toBeCloseTo(-1, 10);
    const east = sunDirection(0, Math.PI / 2);
    expect(east[0]).toBeCloseTo(1, 10);
  });

  it("returns a unit vector", () => {
    expect(Math.hypot(...sunDirection(0.4, 2))).toBeCloseTo(1, 10);
  });
});
