/** Seconds the lighthouse beam takes to turn once. */
export const BEACON_SECONDS = 14;

/** Where the beam points when it stands still (west, out to sea); it is the angle about the vertical axis, from +x. */
export const BEACON_REST = Math.PI;

/** The beam's angle `seconds` into the show, always inside one turn from the rest angle. */
export function beaconAngle(seconds: number): number {
  const turn = (seconds / BEACON_SECONDS) % 1;
  return (BEACON_REST + turn * 2 * Math.PI) % (2 * Math.PI);
}
