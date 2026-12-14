import { SPOUT, SURFACING } from "./surfacing";

/** One soft bell: a sine with a slow attack and a long fade. */
export interface Chime {
  /** Seconds after the sound starts. */
  at: number;
  /** Seconds the note rings. */
  length: number;
  /** Pitch in Hz. */
  frequency: number;
  /** Seconds to reach full volume. */
  attack: number;
  /** Volume at the top of the attack, from 0 to 1. */
  peak: number;
}

const bell = (at: number, frequency: number): Chime => ({
  at,
  length: 2.4,
  frequency,
  attack: 0.04,
  peak: 0.05,
});

/** D major pentatonic, climbing as the layers rise. */
export const RAISE: readonly Chime[] = [
  bell(0, 293.66),
  bell(0.2, 369.99),
  bell(0.4, 440),
  bell(0.65, 587.33),
];

/** Two notes falling as the island is flattened. */
export const SETTLE: readonly Chime[] = [
  { at: 0, length: 1.6, frequency: 440, attack: 0.04, peak: 0.035 },
  { at: 0.22, length: 1.8, frequency: 293.66, attack: 0.04, peak: 0.035 },
];

/** Each bell also rings its octave, softer, which is what makes it read as a bell and not a beep. */
export const BELL_PARTIALS = [
  [1, 1],
  [2, 0.2],
] as const;

/** A faint sea: filtered noise that swells and fades, with a thinner hiss of foam on top. Every number is a level between 0 and 1 or seconds. */
export const AMBIENCE = {
  level: 0.016,
  /** Seconds each of the two swells takes, kept apart so the sea never settles into a loop. */
  swell: [9.3, 13.7],
  /** The waves' low-pass in Hz: its middle and how far the swell moves it. */
  cutoff: { base: 460, depth: 240, period: 11.3 },
  foam: { level: 0.004, cutoff: 2600, period: 7.1 },
  fadeIn: 3,
  fadeOut: 1.2,
} as const;

/** The call of the animal that surfaces now and then: pitch points as [fraction of the call, Hz]. */
export const WHALE = {
  glide: [
    [0, 130],
    [0.3, 215],
    [0.62, 185],
    [1, 98],
  ],
  /** Seconds after the surfacing begins, and how long the call lasts. */
  callDelay: 1,
  length: 3.4,
  attack: 0.6,
  release: 1.4,
  peak: 0.05,
  /** Each harmonic and its share of the volume. */
  harmonics: [
    [1, 1],
    [2, 0.32],
    [3, 0.1],
  ],
  vibrato: { rate: 5.1, depth: 5 },
  /** A breath of noise as the spout is blown. */
  spout: { length: 0.6, cutoff: 1500, peak: 0.02 },
} as const;

/** The pitch `u` of the way through a glide, read along straight lines between its points and held at the ends. */
export function glideAt(
  points: readonly (readonly [number, number])[],
  u: number
): number {
  const first = points[0] as readonly [number, number];
  const last = points[points.length - 1] as readonly [number, number];
  if (u <= first[0]) return first[1];
  if (u >= last[0]) return last[1];
  const next = points.findIndex(([at]) => at >= u);
  const [from, fromHz] = points[next - 1] as readonly [number, number];
  const [to, toHz] = points[next] as readonly [number, number];
  return fromHz + ((toHz - fromHz) * (u - from)) / (to - from);
}

/** Seconds into a surfacing at which the spout begins. */
export function spoutDelay(): number {
  return SPOUT[0] * SURFACING.seconds;
}
