/** Petals fall in Pretoria through October and November. */
export function isPetalSeason(date: Date): boolean {
  return [9, 10].includes(date.getMonth());
}

export interface Petal {
  /** Horizontal start, in vw. */
  left: number;
  /** Sideways drift over the fall, in vw. */
  drift: number;
  /** Seconds before the petal starts falling. */
  delay: number;
  /** Seconds to fall the full height. */
  duration: number;
  /** Petal length in px. */
  size: number;
}

/** The whole fall lasts no longer than this, so it needs no pause control (WCAG 2.2.2). */
export const PETAL_PASS_SECONDS = 5;

/**
Lays out petal `index` of `count` for one short pass. Deterministic, so the
spread is even and testable: columns are spaced across the width, and the
other values cycle through small co-prime sets so no two neighbours move alike.
Every petal has landed by PETAL_PASS_SECONDS.
*/
export function petal(index: number, count: number): Petal {
  return {
    left: ((index + 0.5) / count) * 100,
    drift: ((index * 7) % 11) - 5,
    delay: ((index * 3) % 7) * 0.2,
    duration: 3 + ((index * 5) % 4) * 0.1,
    size: 9 + ((index * 5) % 6),
  };
}
