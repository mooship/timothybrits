import type { Point } from "./geometry";
import { craterLip, SUMMIT } from "./terrain";

/**
A streak of dark rock running down the cone from the crater's lip. It leaves
at `angle` (radians from east, turning towards south), runs `length` along the
slope and winds a little as it goes. Its width is `width` at the lip and tapers
to a third of that at its foot.
*/
export interface Flow {
  angle: number;
  length: number;
  width: number;
  /** How far it winds from a straight run, in island units, and where in the wave it starts. */
  sway: number;
  phase: number;
}

/** Three streaks on the flank that faces the first view, none the same. */
export const FLOWS: readonly Flow[] = [
  { angle: 1.2, length: 0.31, width: 0.022, sway: 0.016, phase: 0.4 },
  { angle: 1.62, length: 0.27, width: 0.018, sway: 0.014, phase: 2.1 },
  { angle: 1.98, length: 0.3, width: 0.02, sway: 0.018, phase: 4.2 },
];

const STEPS = 48;

/** How wide a flow is a fraction `t` (0 at the lip, 1 at its foot) of the way down. */
export function flowWidth({ width }: Pick<Flow, "width">, t: number): number {
  return width * (1 - (2 / 3) * t);
}

/** The points along a flow's middle, from the lip to its foot. */
export function flowPoints({ angle, length, sway, phase }: Flow): Point[] {
  const lip = craterLip();
  const points: Point[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const reach = lip + (length - lip) * t;
    const turn =
      angle + (sway / Math.max(reach, 0.01)) * Math.sin(t * 9 + phase);
    points.push([
      SUMMIT[0] + reach * Math.cos(turn),
      SUMMIT[1] + reach * Math.sin(turn),
    ]);
  }
  return points;
}
