import type { Point, Vec3 } from "./geometry";

const LATITUDE = (-25.75 * Math.PI) / 180;
const LONGITUDE = 28.19;
const DEGREE = Math.PI / 180;

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
Where the sun is over Pretoria at a moment, and how the island should be lit:
`elevation` above the horizon and `azimuth` clockwise from north, in radians;
`strength` from 0 at night to 1 in full day; `warmth` from 0 at midday to 1 at
sunrise and sunset. Good to a degree or two, which is all a lamp needs.
*/
export function daylight(moment: Date): {
  elevation: number;
  azimuth: number;
  strength: number;
  warmth: number;
} {
  const yearStart = Date.UTC(moment.getUTCFullYear(), 0, 1);
  const day = Math.floor((moment.getTime() - yearStart) / 86_400_000) + 1;
  const declination =
    -23.44 * DEGREE * Math.cos(((2 * Math.PI) / 365) * (day + 10));
  const b = (2 * Math.PI * (day - 81)) / 364;
  const equationMinutes =
    9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const utcHours =
    moment.getUTCHours() +
    moment.getUTCMinutes() / 60 +
    moment.getUTCSeconds() / 3600;
  const solarHours = utcHours + LONGITUDE / 15 + equationMinutes / 60;
  const hourAngle = (solarHours - 12) * 15 * DEGREE;
  const elevation = Math.asin(
    Math.sin(LATITUDE) * Math.sin(declination) +
      Math.cos(LATITUDE) * Math.cos(declination) * Math.cos(hourAngle)
  );
  const fromSouth = Math.atan2(
    Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(LATITUDE) -
      Math.tan(declination) * Math.cos(LATITUDE)
  );
  const azimuth = (fromSouth + Math.PI) % (2 * Math.PI);
  return {
    elevation,
    azimuth,
    strength: smoothstep(-6 * DEGREE, 12 * DEGREE, elevation),
    warmth: 1 - smoothstep(2 * DEGREE, 25 * DEGREE, elevation),
  };
}

/** The unit direction towards a sun at `elevation` and `azimuth`, with north at the back of the map (−z) and east on the right (+x). */
export function sunDirection(elevation: number, azimuth: number): Vec3 {
  return [
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
    -Math.cos(elevation) * Math.cos(azimuth),
  ];
}

/**
Where a sun in the direction `light` shines back off the water (y = 0) to an
eye at `eye`, as an [x, z] point. Null when the eye is under the water or the
sun is below the horizon.
*/
export function glintPoint(eye: Vec3, light: Vec3): Point | null {
  if (eye[1] <= 0 || light[1] <= 0) return null;
  const s = eye[1] / light[1];
  return [eye[0] + s * light[0], eye[2] + s * light[2]];
}

/** The unit direction of a sun whose glint, seen from `eye`, lands on `glint`. */
export function sunFor(eye: Vec3, [x, z]: Point): Vec3 {
  const direction = [x - eye[0], eye[1], z - eye[2]] as const;
  const length = Math.hypot(...direction);
  return [direction[0] / length, direction[1] / length, direction[2] / length];
}
