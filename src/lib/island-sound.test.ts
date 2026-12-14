import { describe, expect, it } from "vitest";
import {
  AMBIENCE,
  glideAt,
  RAISE,
  SETTLE,
  spoutDelay,
  WHALE,
} from "./island-sound";
import { SPOUT, SURFACING } from "./surfacing";

const audible = (hz: number) => hz >= 60 && hz <= 4000;

describe("the chimes", () => {
  it("rise as the island rises and fall as it settles", () => {
    const pitches = (notes: typeof RAISE) => notes.map((n) => n.frequency);
    expect(pitches(RAISE)).toEqual([...pitches(RAISE)].sort((a, b) => a - b));
    expect(pitches(SETTLE)).toEqual([...pitches(SETTLE)].sort((a, b) => b - a));
  });

  it("stay quiet, soft at the start and clear of one another's ends", () => {
    for (const note of [...RAISE, ...SETTLE]) {
      expect(audible(note.frequency)).toBe(true);
      expect(note.peak).toBeLessThanOrEqual(0.06);
      expect(note.attack).toBeGreaterThanOrEqual(0.02);
      expect(note.attack).toBeLessThan(note.length);
    }
    const starts = RAISE.map((n) => n.at);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });
});

describe("the sea", () => {
  it("is a faint bed that fades in slower than it fades out", () => {
    expect(AMBIENCE.level).toBeLessThanOrEqual(0.02);
    expect(AMBIENCE.foam.level).toBeLessThan(AMBIENCE.level);
    expect(AMBIENCE.fadeIn).toBeGreaterThan(AMBIENCE.fadeOut);
  });

  it("swells slowly, with periods that do not line up", () => {
    const [a, b] = AMBIENCE.swell;
    expect(a).toBeGreaterThan(5);
    expect(b).toBeGreaterThan(5);
    expect(a / b).not.toBeCloseTo(Math.round(a / b), 1);
    expect(audible(AMBIENCE.cutoff.base)).toBe(true);
  });
});

describe("glideAt", () => {
  const points = [
    [0, 100],
    [0.5, 200],
    [1, 100],
  ] as const;

  it("reads the pitch along the line between points", () => {
    expect(glideAt(points, 0)).toBe(100);
    expect(glideAt(points, 0.25)).toBe(150);
    expect(glideAt(points, 0.5)).toBe(200);
    expect(glideAt(points, 0.75)).toBe(150);
  });

  it("holds the ends outside the glide", () => {
    expect(glideAt(points, -1)).toBe(100);
    expect(glideAt(points, 2)).toBe(100);
  });
});

describe("the whale", () => {
  it("sings low, in a gentle rise and fall, and is gone before the dive ends", () => {
    for (const [, hz] of WHALE.glide) expect(audible(hz)).toBe(true);
    expect(Math.max(...WHALE.glide.map(([, hz]) => hz))).toBeLessThan(400);
    expect(WHALE.callDelay + WHALE.length).toBeLessThanOrEqual(
      SURFACING.seconds + 1
    );
    expect(WHALE.peak).toBeLessThanOrEqual(0.06);
  });

  it("blows its spout when the picture does", () => {
    expect(spoutDelay()).toBeCloseTo(SPOUT[0] * SURFACING.seconds);
    expect(WHALE.spout.peak).toBeLessThanOrEqual(0.03);
  });
});
