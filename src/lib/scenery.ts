import type { Point } from "./geometry";
import { boatAt, footprint } from "./island-life";
import { LANDMARKS, type LandmarkId } from "./landmarks";
import { scatterSpots } from "./scatter";
import { DEPTHS, heightAt, onBoard, SUMMIT } from "./terrain";

/**
The small things that make the island feel lived in, and where each stands.
Every one is placed from the height field, so the raised model and any test
read the same spots, and each stays clear of every landmark, of the others and
of the boat's route.
*/
export type SceneryKind =
  | "jetty"
  | "windmill"
  | "stall"
  | "washing-line"
  | "net-frame"
  | "terrace-hut"
  | "summit-flag";

/** Where one thing stands, and the way it faces: a turn about the vertical axis that points a model built along +x, as the boat's `heading` does. */
export interface Placement {
  x: number;
  y: number;
  heading: number;
}

/** How far from every landmark a prop stands: past the pad that levels the ground under it, with room for its label's stalk. */
export const SCENERY_GAP = 0.13;
/** How far from the boat's route a prop standing in the water keeps. */
export const ROUTE_GAP = 0.08;
/** How far a jetty reaches out from the shore. */
export const JETTY_LENGTH = 0.085;

const SHALLOWS = [DEPTHS[1] * 0.8, -0.006] as const;

const clear = (x: number, y: number) =>
  LANDMARKS.every(
    (landmark) => Math.hypot(x - landmark.x, y - landmark.y) > SCENERY_GAP
  );

let route: Point[] | undefined;
/** The boat's route, sampled. */
function boatRoute(): Point[] {
  if (!route) {
    route = [];
    for (let i = 0; i < 360; i++) {
      const { x, z } = boatAt(i / 360);
      route.push([x, z]);
    }
  }
  return route;
}

const faceDownhill = (x: number, y: number) =>
  Math.atan2(-(y - SUMMIT[1]), x - SUMMIT[0]);

/**
A jetty: it starts on the shore nearest one of the `near` landmarks that has
a free stretch of coast, and reaches `JETTY_LENGTH` out into the shallows. Its
heading points out to sea. Found by looking outward from each landmark in
turn for the point where the land ends.
*/
export function jettySite(
  near: readonly LandmarkId[],
  taken: readonly Point[]
): Placement | undefined {
  const route = boatRoute();
  const candidates = LANDMARKS.filter(({ id }) => near.includes(id))
    .sort((a, b) => near.indexOf(a.id) - near.indexOf(b.id))
    .map((landmark) =>
      Array.from({ length: 72 }, (_, i) => {
        const turn = (i / 72) * Math.PI * 2;
        const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
        let reach = 0;
        while (
          reach < 0.5 &&
          heightAt(landmark.x + dx * reach, landmark.y + dz * reach) > 0
        )
          reach += 0.005;
        const root: Point = [landmark.x + dx * reach, landmark.y + dz * reach];
        const tip: Point = [
          root[0] + dx * JETTY_LENGTH,
          root[1] + dz * JETTY_LENGTH,
        ];
        const tipHeight = heightAt(tip[0], tip[1]);
        const ok =
          reach > SCENERY_GAP &&
          reach < 0.4 &&
          clear(root[0], root[1]) &&
          tipHeight > SHALLOWS[0] &&
          tipHeight < SHALLOWS[1] &&
          onBoard(tip, 0.12) &&
          route.every(
            ([a, b]) => Math.hypot(a - tip[0], b - tip[1]) > ROUTE_GAP
          ) &&
          apart(root[0], root[1], taken);
        return { ok, reach, spot: { x: root[0], y: root[1], heading: -turn } };
      }).filter(({ ok }) => ok)
    )
    .map((found) => {
      const nearest = Math.min(...found.map(({ reach }) => reach));
      return found.find(({ reach }) => reach === nearest)?.spot;
    });
  return candidates.find((spot) => spot !== undefined);
}

/** One level spot near some landmarks, between two heights, clear of everything already placed. */
export function levelSpot(
  near: readonly LandmarkId[],
  heights: readonly [number, number],
  radius: number,
  taken: readonly Point[]
): Placement | undefined {
  const points = LANDMARKS.filter(({ id }) => near.includes(id)).map(
    ({ x, y }): Point => [x, y]
  );
  const found = scatterSpots(points, 3000, {
    heights,
    avoid: taken,
    gap: 0.02,
  });
  const [x, y] =
    found.find(([fx, fy]) => {
      const { low, high } = footprint(fx, fy, radius);
      return low === high && clear(fx, fy) && apart(fx, fy, taken);
    }) ?? [];
  return x === undefined || y === undefined
    ? undefined
    : { x, y, heading: faceDownhill(x, y) };
}

/** Whether (x, y) is more than 0.1 from every point in `taken`. */
const apart = (x: number, y: number, taken: readonly Point[]) =>
  taken.every(([a, b]) => Math.hypot(x - a, y - b) > 0.1);

/** Looks for a spot for one kind of prop, given the spots already taken. */
export type Finder = (taken: readonly Point[]) => Placement | undefined;

/** Places each kind in order, each clear of those before it. A kind with no room is left out. */
export function planScenery(
  steps: readonly (readonly [SceneryKind, Finder])[]
): Partial<Record<SceneryKind, Placement>> {
  const taken: Point[] = [];
  const result: Partial<Record<SceneryKind, Placement>> = {};
  for (const [kind, find] of steps) {
    const spot = find(taken);
    if (!spot) continue;
    result[kind] = spot;
    taken.push([spot.x, spot.y]);
  }
  return result;
}

let plan: Partial<Record<SceneryKind, Placement>> | undefined;

/** Where each prop stands, found on first use and the same every time. */
export function sceneryPlan(): Readonly<
  Partial<Record<SceneryKind, Placement>>
> {
  plan ??= planScenery([
    [
      "jetty",
      (taken) => jettySite(["harbour", "house", "keep", "greenhouse"], taken),
    ],
    [
      "terrace-hut",
      (taken) =>
        levelSpot(
          ["house", "keep", "ruins", "harbour"],
          [0.1, 0.2],
          0.03,
          taken
        ),
    ],
    [
      "stall",
      (taken) =>
        levelSpot(
          ["harbour", "greenhouse", "workshop"],
          [0.1, 0.3],
          0.03,
          taken
        ),
    ],
    [
      "net-frame",
      (taken) =>
        levelSpot(["keep", "ruins", "house"], [0.1, 0.2], 0.025, taken),
    ],
    [
      "windmill",
      (taken) => levelSpot(["workshop", "library"], [0.25, 0.42], 0.03, taken),
    ],
    [
      "washing-line",
      (taken) => levelSpot(["greenhouse", "house"], [0.1, 0.3], 0.03, taken),
    ],
    ["summit-flag", () => ({ x: SUMMIT[0], y: SUMMIT[1], heading: 0 })],
  ]);
  return plan;
}

/** Every placed prop's spot, for the ground cover to keep clear of. */
export function sceneryPoints(): Point[] {
  return Object.values(sceneryPlan()).map(({ x, y }): Point => [x, y]);
}
