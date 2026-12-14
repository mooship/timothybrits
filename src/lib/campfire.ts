/** How many embers drift up from the fire. */
export const EMBERS = 3;
/** Seconds an ember takes to rise and fade. */
const EMBER_LIFE = 3.4;

/**
A gentle, repeatable flicker for the flame: a factor near 1 (0.85 to 1.15 at
most) made from three sines that never line up. `phase` puts a second tongue
of flame out of step with the first.
*/
export function flicker(seconds: number, phase = 0): number {
  const t = seconds + phase;
  return (
    1 +
    0.07 * Math.sin(t * 7.3) +
    0.05 * Math.sin(t * 11.7 + 1.3) +
    0.03 * Math.sin(t * 17.9 + 2.9)
  );
}

/**
Where one ember is `seconds` into the show: `rise` runs from 0 to just under
1 over its life, `drift` is a slow sideways sway from -1 to 1, and `opacity`
fades in and out so it never pops. The embers start at different moments.
*/
export function emberAt(
  seconds: number,
  index: number
): { rise: number; drift: number; opacity: number } {
  const turn = (seconds / EMBER_LIFE + index * 0.37) % 1;
  const rise = turn - Math.floor(turn);
  return {
    rise,
    drift: Math.sin(rise * 6 + index * 2.1),
    opacity: Math.sin(rise * Math.PI) ** 2 * 0.8,
  };
}
