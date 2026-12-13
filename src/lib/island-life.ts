import { heightAt, type Point, terraceAt } from "./island";
import type { Vec3 } from "./tropic";

/**
The lowest and highest terrace under a building of the given radius centred on
(x, y). A building stands on the highest so it never sinks into a step, on a
plinth down to the lowest.
*/
export function footprint(
  x: number,
  y: number,
  radius: number
): { low: number; high: number } {
  const terraces = [terraceAt(heightAt(x, y))];
  for (const reach of [radius / 2, radius]) {
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      terraces.push(
        terraceAt(
          heightAt(x + reach * Math.cos(angle), y + reach * Math.sin(angle))
        )
      );
    }
  }
  return { low: Math.min(...terraces), high: Math.max(...terraces) };
}

/** The part of the sight line nearest the target that is not checked: the target stands on that ground. */
const NEAR_TARGET = 0.08;

/**
Whether the ground hides `target` from `eye`. `ground` gives the height of the
land at an (x, z) point; the line between the two is sampled `steps` times.
*/
export function occluded(
  eye: Vec3,
  target: Vec3,
  ground: (x: number, z: number) => number,
  steps = 40
): boolean {
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    if (f > 1 - NEAR_TARGET) break;
    const x = eye[0] + (target[0] - eye[0]) * f;
    const y = eye[1] + (target[1] - eye[1]) * f;
    const z = eye[2] + (target[2] - eye[2]) * f;
    if (ground(x, z) > y) return true;
  }
  return false;
}

/** A label on screen: centred on x, with its bottom edge at y. */
export interface ScreenLabel {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
How far to lift each label so none overlaps another by less than `gap`. The
label lowest on the screen, nearest the eye, stays put and the ones behind
rise above it.
*/
export function spreadLabels(
  labels: readonly ScreenLabel[],
  gap: number
): number[] {
  const lifts = labels.map(() => 0);
  const order = labels
    .map((label, index) => ({ label, index }))
    .sort((a, b) => b.label.y - a.label.y || a.index - b.index);
  const placed: { left: number; right: number; top: number; bottom: number }[] =
    [];
  for (const { label, index } of order) {
    const left = label.x - label.width / 2;
    const right = label.x + label.width / 2;
    let bottom = label.y;
    let moved = true;
    while (moved) {
      moved = false;
      for (const box of placed) {
        const across = left < box.right + gap && box.left < right + gap;
        const top = bottom - label.height;
        const down = top < box.bottom + gap && box.top < bottom + gap;
        if (across && down) {
          bottom = box.top - gap;
          moved = true;
        }
      }
    }
    lifts[index] = label.y - bottom;
    placed.push({ left, right, top: bottom - label.height, bottom });
  }
  return lifts;
}

/**
The boat's route: a rounded rectangle (a superellipse) in the open water
around the island, and how long one lap takes.
*/
export const BOAT_ROUTE = {
  halfWidth: 0.96,
  halfDepth: 0.6,
  roundness: 4,
  lapSeconds: 240,
} as const;

function route(): { points: Point[]; lengths: number[] } {
  const { halfWidth, halfDepth, roundness } = BOAT_ROUTE;
  const points: Point[] = [];
  const samples = 720;
  for (let i = 0; i <= samples; i++) {
    const angle = (i / samples) * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    points.push([
      halfWidth * Math.sign(c) * Math.abs(c) ** (2 / roundness),
      halfDepth * Math.sign(s) * Math.abs(s) ** (2 / roundness),
    ]);
  }
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1] as Point;
    const [bx, bz] = points[i] as Point;
    lengths.push((lengths[i - 1] as number) + Math.hypot(bx - ax, bz - az));
  }
  return { points, lengths };
}

const ROUTE = route();

/**
Where the boat is `turns` laps round (any number; it wraps), at an even
speed. `heading` is the turn about the vertical axis that points a bow built
along +x the way the boat is sailing.
*/
export function boatAt(turns: number): {
  x: number;
  z: number;
  heading: number;
} {
  const { points, lengths } = ROUTE;
  const total = lengths.at(-1) as number;
  const along = (turns - Math.floor(turns)) * total;
  let i = 1;
  while (i < lengths.length - 1 && (lengths[i] as number) < along) i++;
  const [ax, az] = points[i - 1] as Point;
  const [bx, bz] = points[i] as Point;
  const start = lengths[i - 1] as number;
  const f = (along - start) / ((lengths[i] as number) - start);
  return {
    x: ax + (bx - ax) * f,
    z: az + (bz - az) * f,
    heading: Math.atan2(-(bz - az), bx - ax),
  };
}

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
