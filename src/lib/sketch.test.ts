import { describe, expect, it } from "vitest";
import {
  dotPath,
  frame,
  gridToWorld,
  kilometresAcross,
  pathData,
} from "./sketch";
import { BASEMAP_BOUNDS, toWorld } from "./tiles";

describe("frame", () => {
  it("keeps the map's proportions and places its corners on the edges", () => {
    const sheet = frame(BASEMAP_BOUNDS, 1000);
    expect(sheet.width).toBe(1000);
    expect(sheet.height).toBeGreaterThan(800);
    expect(sheet.height).toBeLessThan(950);
    const [x0, y0] = sheet.place(toWorld(27.95, -25.55));
    const [x1, y1] = sheet.place(toWorld(28.45, -25.95));
    expect(x0).toBeCloseTo(0);
    expect(y0).toBeCloseTo(0);
    expect(x1).toBeCloseTo(1000);
    expect(y1).toBeCloseTo(sheet.height, 0);
  });
});

describe("gridToWorld", () => {
  it("maps a tile's corners to world coordinates", () => {
    const tile = { z: 1, x: 1, y: 0 };
    expect(gridToWorld(tile, 4096, { x: 0, y: 0 })).toEqual([0.5, 0]);
    expect(gridToWorld(tile, 4096, { x: 4096, y: 4096 })).toEqual([1, 0.5]);
  });
});

describe("pathData", () => {
  it("writes negative steps without a separating space", () => {
    expect(
      pathData([
        [
          [10, 10],
          [7, 12],
          [9, 8],
          [6, 5],
        ],
      ])
    ).toBe("M10 10l-3 2 2-4-3-3");
  });

  it("writes each line as a subpath in whole units", () => {
    expect(
      pathData([
        [
          [0, 0],
          [10.4, 5.6],
        ],
        [
          [1, 1],
          [2, 2],
        ],
      ])
    ).toBe("M0 0l10 6M1 1l1 1");
  });

  it("drops repeated points and lines that round to one point", () => {
    expect(
      pathData([
        [
          [0, 0],
          [0.2, 0.3],
          [3, 3],
        ],
        [
          [5, 5],
          [5.1, 5.1],
        ],
      ])
    ).toBe("M0 0l3 3");
  });

  it("skips points closer than the step but keeps each line's end", () => {
    expect(
      pathData(
        [
          [
            [0, 0],
            [1, 0],
            [5, 0],
            [6, 0],
          ],
        ],
        { minStep: 3 }
      )
    ).toBe("M0 0l5 0 1 0");
  });

  it("closes polygon rings", () => {
    expect(
      pathData(
        [
          [
            [0, 0],
            [4, 0],
            [4, 4],
          ],
        ],
        { closed: true }
      )
    ).toBe("M0 0l4 0 0 4Z");
  });
});

describe("kilometresAcross", () => {
  it("measures the sheet's width along its middle latitude", () => {
    // Half a degree of longitude at 25.75° south is about 50 km.
    expect(kilometresAcross(BASEMAP_BOUNDS)).toBeCloseTo(50.1, 1);
    expect(kilometresAcross([0, -1, 1, 1])).toBeCloseTo(111.3, 1);
  });
});

describe("dotPath", () => {
  it("writes each point as a dot that a round line cap draws", () => {
    expect(
      dotPath([
        [1.5, 2],
        [3, 4.2],
      ])
    ).toBe("M1.5 2h0M3 4.2h0");
  });
});
