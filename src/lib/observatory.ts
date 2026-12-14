import { smooth } from "./ease";

/** Seconds from one turn of the observatory's dome to the next. */
export const DOME_PERIOD = 60;
/** How long the dome rests at the start of each cycle before it turns. */
export const DOME_REST = 30;
/** How long a turn takes. */
export const DOME_TURN_LENGTH = 7;
/** How far the dome turns each cycle (a half turn, so two cycles bring it home). */
export const DOME_TURN = Math.PI;

/**
How far the observatory's dome has turned about its vertical axis `seconds`
into the show: at rest for most of a cycle, then a slow eased half turn, and
never backwards. Two cycles are a whole number of turns, so the 120 seconds
the island shows under reduced motion looks the same as the start.
*/
export function domeAngle(seconds: number): number {
  const cycle = Math.floor(seconds / DOME_PERIOD);
  const into = seconds - cycle * DOME_PERIOD;
  return (cycle + smooth((into - DOME_REST) / DOME_TURN_LENGTH)) * DOME_TURN;
}
