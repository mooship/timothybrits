import type { Point } from "./geometry";
import { boatAt } from "./island-life";
import { LANDMARKS } from "./landmarks";
import { BOARD, DEPTHS, heightAt } from "./terrain";

/** Seconds after the island is raised that the first surfacing comes, so most visitors who linger see it. */
export const FIRST_WINDOW = [20, 60] as const;
/** Seconds between one surfacing and the next: several minutes, so it stays rare. */
export const GAP_WINDOW = [180, 600] as const;

/** A random number in [low, high) from a source of numbers in [0, 1). */
function between(random: () => number, [low, high]: readonly [number, number]) {
  return low + random() * (high - low);
}

/** Seconds to wait after the island is raised for the first surfacing. */
export function firstDelay(random: () => number): number {
  return between(random, FIRST_WINDOW);
}

/** Seconds to wait after a surfacing for the next. */
export function nextGap(random: () => number): number {
  return between(random, GAP_WINDOW);
}

/**
A wait that only runs while told to, so it counts the time the island is
raised, on screen and in a visible tab and nothing else. Times are in
milliseconds from any clock that only goes forward.
*/
export function countdown(milliseconds: number): {
  run(now: number): void;
  pause(now: number): void;
  left(now: number): number;
} {
  let remaining = milliseconds;
  let since: number | undefined;
  const left = (now: number) =>
    Math.max(0, remaining - (since === undefined ? 0 : now - since));
  return {
    run(now) {
      since ??= now;
    },
    pause(now) {
      remaining = left(now);
      since = undefined;
    },
    left,
  };
}

/** How the creature is built and moves, in island units and seconds. */
export const SURFACING = { seconds: 7.4, travel: 0.04 } as const;
/** How far any part of the creature reaches from its origin: the nose is at +0.072 and the fluke tip at about -0.1 once built at its size. */
export const BODY_HALF = 0.1;
/** The reach of one swim from its middle: half the body and half the travel. */
export const REACH = BODY_HALF + SURFACING.travel / 2;
/** The nearest a swim's middle may be to the boat's route: the body, the boat's hull and half the travel. */
export const ROUTE_CLEAR = BODY_HALF + 0.04 + SURFACING.travel / 2;
/** The nearest a swim's middle may be to a landmark: the raised labels stand over the landmarks, so this keeps the swim well clear of them too. */
const LANDMARK_CLEAR = 0.2;
/** The back of the island is hidden from the first view, so swims keep in front of this. */
const FRONT = -0.2;
/** Half the board's width and depth: a swim's middle keeps inside this. */
const HALF_BOARD = [BOARD.width / 2, BOARD.depth / 2] as const;
const GRID = 0.02;
const WATERLINE = 0.0015;
/** How far the body's centre sinks below the water, and how far it lifts at the top of the arch. */
const SUNK = 0.06;
const LIFT = 0.064;
/** How much deeper the last of the dive takes the body, so the tail slips under after the fluke has lifted. */
const DIVE = 0.06;
/** How far the back bends at the top of the arch, in radians, with the nose and tail dipping either side. */
const ARCH = 0.5;
/** The nose tilts this far up as it rises and down as it dives. */
const PITCH = 0.8;
const NOSE = 0.072;
const BACK = 0.019;
/** The spout is blown between these fractions of a surfacing, as the back breaks the surface. */
const SPOUT = [0.28, 0.48] as const;

let spots: Point[] | undefined;

/**
Where a swim may be centred: deep open water, beyond the last shore band, where the
whole of it stays that deep, on the board, at the front of the island and clear
of the boat's route and every landmark. Built on first use.
*/
export function openWater(): Point[] {
  if (spots) return spots;
  const route: Point[] = [];
  for (let i = 0; i < 360; i++) {
    const { x, z } = boatAt(i / 360);
    route.push([x, z]);
  }
  const deep = (x: number, z: number) => heightAt(x, z) < DEPTHS[1];
  const found: Point[] = [];
  for (let x = -HALF_BOARD[0]; x <= HALF_BOARD[0]; x += GRID) {
    for (let z = FRONT; z <= HALF_BOARD[1]; z += GRID) {
      if (
        Math.abs(x) + REACH >= HALF_BOARD[0] ||
        Math.abs(z) + REACH >= HALF_BOARD[1]
      )
        continue;
      let clear = deep(x, z);
      for (let i = 0; clear && i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2;
        clear = deep(x + REACH * Math.cos(angle), z + REACH * Math.sin(angle));
      }
      if (
        clear &&
        route.every(([a, b]) => Math.hypot(a - x, b - z) > ROUTE_CLEAR) &&
        LANDMARKS.every(
          (landmark) =>
            Math.hypot(landmark.x - x, landmark.y - z) > LANDMARK_CLEAR
        )
      )
        found.push([x, z]);
    }
  }
  spots = found;
  return found;
}

/** Where one surfacing happens, the middle of its swim, and which way the creature swims, as a boat's `heading` turns its bow. */
export interface Surfacing {
  x: number;
  z: number;
  heading: number;
}

/** Picks where the next surfacing happens and which way it faces. */
export function planSurfacing(random: () => number): Surfacing {
  const water = openWater();
  const [x, z] = water[Math.floor(random() * water.length)] as Point;
  return { x, z, heading: random() * Math.PI * 2 };
}

/**
The creature at a moment. `y` is the middle of its body above the water (below
zero when sunk), `pitch` tilts the nose up, `fluke` bends the tail down, `spout`
runs from 0 to 1 and back, `arch` bends the back so the nose and tail dip, and `shown` says whether any of it is above water.
*/
export interface Pose {
  x: number;
  z: number;
  heading: number;
  y: number;
  pitch: number;
  fluke: number;
  arch: number;
  spout: number;
  shown: boolean;
}

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** The pose a fraction `u` of the way through a surfacing, spout and fluke included. */
function poseAt(plan: Surfacing, u: number, still: boolean): Pose {
  const along = SURFACING.travel * (u - 0.5);
  const y =
    -SUNK + LIFT * Math.sin(Math.PI * u) ** 0.8 - DIVE * smoothstep(0.75, 1, u);
  const pitch = PITCH * Math.cos(Math.PI * u);
  const highest = Math.max(
    y + BACK * Math.cos(pitch),
    y + NOSE * Math.sin(pitch),
    y - BODY_HALF * Math.sin(pitch)
  );
  return {
    x: plan.x + along * Math.cos(plan.heading),
    z: plan.z - along * Math.sin(plan.heading),
    heading: plan.heading,
    y,
    pitch: still ? 0 : pitch,
    fluke: still ? 0 : 0.7 * smoothstep(0.6, 0.9, u),
    arch: ARCH * Math.sin(Math.PI * u),
    spout:
      !still && u > SPOUT[0] && u < SPOUT[1]
        ? Math.sin((Math.PI * (u - SPOUT[0])) / (SPOUT[1] - SPOUT[0]))
        : 0,
    shown: highest > WATERLINE,
  };
}

/** The creature `t` seconds into a surfacing: under the water before and after. */
export function whalePose(plan: Surfacing, t: number): Pose {
  return poseAt(plan, Math.min(1, Math.max(0, t / SURFACING.seconds)), false);
}

/** A single calm, still shape at the top of the arch, for a visitor who prefers less motion. */
export function stillPose(plan: Surfacing): Pose {
  return { ...poseAt(plan, 0.5, true), y: LIFT - SUNK };
}
