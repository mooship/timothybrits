import { describe, expect, it } from "vitest";
import type { Point } from "./geometry";
import { daylight, glintPoint, sunDirection, sunFor } from "./sun";

const degrees = (radians: number) => (radians * 180) / Math.PI;
/** A time in Pretoria (UTC+2) on a given day, as a Date. */
const pretoria = (iso: string) => new Date(`${iso}+02:00`);

describe("glintPoint", () => {
  it("puts an overhead sun straight under an eye above it", () => {
    expect(glintPoint([0.3, 2, -0.4], [0, 1, 0])).toEqual([0.3, -0.4]);
  });

  it("puts a sun behind the scene between it and the eye", () => {
    const [x, z] = glintPoint([0, 1, 1], [0, 1, -1]) as Point;
    expect(x).toBeCloseTo(0, 10);
    expect(z).toBeCloseTo(0, 10);
  });

  it("has no glint with the eye under water or the sun below the horizon", () => {
    expect(glintPoint([0, -1, 0], [0, 1, 0])).toBeNull();
    expect(glintPoint([0, 1, 0], [0, -1, 0])).toBeNull();
  });
});

describe("sunFor", () => {
  it("points the sun so its glint lands where asked", () => {
    const eye = [0.2, 1.55, 2.05] as const;
    const [x, z] = glintPoint(eye, sunFor(eye, [0.7, -0.5])) as Point;
    expect(x).toBeCloseTo(0.7, 10);
    expect(z).toBeCloseTo(-0.5, 10);
  });

  it("returns a unit vector", () => {
    const [x, y, z] = sunFor([0, 1, 1], [0.5, 0]);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 10);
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
