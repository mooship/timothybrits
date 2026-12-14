import { describe, expect, it } from "vitest";
import {
  BOAT_ROUTE,
  boatAt,
  footprint,
  type LabelView,
  occluded,
  placeLabels,
  terraceLookup,
  viewChanged,
} from "./island-life";
import { LANDMARKS } from "./landmarks";
import { BOARD, heightAt, ISLAND_DEPTH, terraceAt } from "./terrain";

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
    const straddles = [0.3, 0.4, 0.5].some((x) => {
      const { low, high } = footprint(x, 0, 0.05);
      return high > low;
    });
    expect(straddles).toBe(true);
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

describe("terraceLookup", () => {
  const lookup = terraceLookup();
  const samples: [number, number][] = [];
  for (let x = -BOARD.width / 2; x <= BOARD.width / 2; x += 0.0137) {
    for (let y = -BOARD.depth / 2; y <= BOARD.depth / 2; y += 0.0131) {
      samples.push([x, y]);
    }
  }

  it("reads the terrace the height field gives, off by a step only at an edge", () => {
    let same = 0;
    for (const [x, y] of samples) {
      const exact = terraceAt(heightAt(x, y));
      const near = lookup(x, y);
      expect(Math.abs(near - exact), `${x}, ${y}`).toBeLessThanOrEqual(1);
      if (near === exact) same++;
    }
    expect(samples.length).toBeGreaterThan(10000);
    expect(same / samples.length).toBeGreaterThan(0.97);
  });

  it("gives the same answer every time and calls it sea past the island", () => {
    const first = samples.map(([x, y]) => lookup(x, y));
    expect(samples.map(([x, y]) => lookup(x, y))).toEqual(first);
    expect(lookup(-2, 0)).toBe(0);
    expect(lookup(0, ISLAND_DEPTH + 0.5)).toBe(0);
    expect(lookup(5, 5)).toBe(0);
  });

  it("does not change the answer for the occlusion test of a label on a hill", () => {
    const eye = [0.2, 1.55, 2.05] as const;
    const layer = 0.07;
    let agree = 0;
    for (const { x, y } of LANDMARKS) {
      const exact = occluded(
        eye,
        [x, 0.3, y],
        (gx, gz) => terraceAt(heightAt(gx, gz)) * layer,
        160
      );
      const cached = occluded(
        eye,
        [x, 0.3, y],
        (gx, gz) => lookup(gx, gz) * layer,
        160
      );
      if (exact === cached) agree++;
    }
    expect(agree).toBe(LANDMARKS.length);
  });
});

describe("viewChanged", () => {
  const view: LabelView = {
    eye: [0.2, 1.55, 2.05],
    target: [0, 0.08, 0.05],
    eased: 1,
    width: 800,
    height: 560,
  };

  it("is true for the first view and false for one that is the same", () => {
    expect(viewChanged(undefined, view)).toBe(true);
    expect(viewChanged(view, { ...view, eye: [0.2, 1.55, 2.05] })).toBe(false);
  });

  it("is true when the camera, the rise or the canvas changes", () => {
    expect(viewChanged(view, { ...view, eye: [0.2, 1.55, 2.06] })).toBe(true);
    expect(viewChanged(view, { ...view, target: [0, 0.08, 0.06] })).toBe(true);
    expect(viewChanged(view, { ...view, eased: 0.9 })).toBe(true);
    expect(viewChanged(view, { ...view, width: 801 })).toBe(true);
    expect(viewChanged(view, { ...view, height: 561 })).toBe(true);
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

  it("keeps a lifted label lifted while it still fits, so plates do not hop", () => {
    const apart = [
      { x: 100, y: 90, width: 80, height: 20 },
      { x: 260, y: 100, width: 80, height: 20 },
    ];
    const lifted = [
      { lift: 14, shift: 0, below: false },
      { lift: 0, shift: 0, below: false },
    ];
    expect(placeLabels(apart, 0, 4, roomy)[0]?.lift).toBe(0);
    expect(placeLabels(apart, 0, 4, roomy, lifted)).toEqual(lifted);
  });

  it("keeps a label below its landmark while that still fits", () => {
    const label = [{ x: 100, y: 200, width: 60, height: 20 }];
    expect(
      placeLabels(label, 12, 4, roomy, [{ lift: 0, shift: 0, below: true }])
    ).toEqual([{ lift: 0, shift: 0, below: true }]);
  });

  it("gives up a kept place that would clash or leave the frame", () => {
    const labels = [
      { x: 100, y: 100, width: 80, height: 20 },
      { x: 110, y: 120, width: 80, height: 20 },
    ];
    const [first, second] = placeLabels(labels, 0, 4, roomy, [
      { lift: 0, shift: 0, below: false },
      { lift: 0, shift: 0, below: false },
    ]);
    expect(second).toEqual({ lift: 0, shift: 0, below: false });
    expect(first?.lift).toBeGreaterThan(0);
    const [off] = placeLabels(
      [{ x: 100, y: 30, width: 60, height: 20 }],
      0,
      4,
      roomy,
      [{ lift: 40, shift: 0, below: false }]
    );
    expect(off?.lift).toBe(0);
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
