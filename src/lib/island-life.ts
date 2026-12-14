import type { Point, Vec3 } from "./geometry";
import { heightAt, ISLAND_DEPTH, ISLAND_WIDTH, terraceAt } from "./terrain";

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

/**
A fast stand-in for `terraceAt(heightAt(x, y))`: the island is cut into square
cells `columns` across, and a cell's terrace is read from its middle the first
time anyone asks, then remembered. A label's sight line crosses the same
ground frame after frame, so nearly every lookup after the first few frames is
a read. It is wrong only within half a cell of a terrace edge, by one step,
and the sea beyond the island is 0.
*/
export function terraceLookup(columns = 192): (x: number, y: number) => number {
  const cell = ISLAND_WIDTH / columns;
  const rows = Math.ceil((2 * ISLAND_DEPTH) / cell);
  const known = new Int8Array(columns * rows).fill(-1);
  return (x, y) => {
    const column = Math.floor((x + ISLAND_WIDTH / 2) / cell);
    const row = Math.floor((y + ISLAND_DEPTH) / cell);
    if (column < 0 || column >= columns || row < 0 || row >= rows) return 0;
    const at = row * columns + column;
    if ((known[at] as number) < 0) {
      const middleX = (column + 0.5) * cell - ISLAND_WIDTH / 2;
      const middleY = (row + 0.5) * cell - ISLAND_DEPTH;
      known[at] = terraceAt(heightAt(middleX, middleY));
    }
    return known[at] as number;
  };
}

/** What decides where the labels stand: the camera, the island's rise and the size of the canvas. */
export interface LabelView {
  eye: Vec3;
  target: Vec3;
  eased: number;
  width: number;
  height: number;
}

/** Whether the labels need placing again: false when nothing in the view has changed since they were last placed. */
export function viewChanged(
  previous: LabelView | undefined,
  next: LabelView
): boolean {
  return (
    previous === undefined ||
    previous.eased !== next.eased ||
    previous.width !== next.width ||
    previous.height !== next.height ||
    previous.eye.some((value, axis) => value !== next.eye[axis]) ||
    previous.target.some((value, axis) => value !== next.target[axis])
  );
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

/** A label's landmark on screen, at x and y, and the size of its plate. */
export interface ScreenLabel {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The canvas the labels must stay inside, and how far in from its edges. */
export interface LabelFrame {
  width: number;
  height: number;
  margin: number;
}

/**
Where a plate goes: `lift` lengthens its stalk (or shortens it, when negative),
`shift` slides it sideways off the stalk, and `below` hangs it under the
landmark when there is no room above.
*/
export interface LabelPlacement {
  lift: number;
  shift: number;
  below: boolean;
}

/** A rectangle on the canvas, in pixels. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(value, high));

/**
Places each label on a stalk of `stalk` pixels so none overlaps another by
less than `gap` and every one stays inside the frame. The label lowest on the
screen, nearest the eye, is placed first; the ones behind rise above it, or
hang below their landmark where rising would leave the frame. In a frame too
crowded for that, a label keeps to the frame and may cover another.

Given the placements from the last view, a label keeps its side and its lift
for as long as they still fit, so plates stay put as the island turns instead
of hopping each time two of them cross.
*/
export function placeLabels(
  labels: readonly ScreenLabel[],
  stalk: number,
  gap: number,
  frame: LabelFrame,
  previous: readonly LabelPlacement[] = []
): LabelPlacement[] {
  const { width, height, margin } = frame;
  const places = labels.map(() => ({ lift: 0, shift: 0, below: false }));
  const order = labels
    .map((label, index) => ({ label, index }))
    .sort((a, b) => b.label.y - a.label.y || a.index - b.index);
  const placed: Box[] = [];
  for (const { label, index } of order) {
    if (label.x < 0 || label.x > width || label.y < 0 || label.y > height)
      continue;
    const natural = label.x - label.width / 2;
    const left = Math.max(
      margin,
      Math.min(natural, width - margin - label.width)
    );
    const right = left + label.width;
    const clash = (top: number) =>
      placed.find(
        (box) =>
          left < box.right + gap &&
          box.left < right + gap &&
          top < box.bottom + gap &&
          box.top < top + label.height + gap
      );
    const highest = label.y - stalk - label.height;
    const kept = previous[index];
    if (kept) {
      const keptTop = kept.below
        ? label.y + stalk + kept.lift
        : highest - kept.lift;
      if (
        keptTop >= margin &&
        keptTop + label.height <= height - margin &&
        !clash(keptTop)
      ) {
        places[index] = {
          lift: kept.lift,
          shift: left - natural,
          below: kept.below,
        };
        placed.push({
          left,
          right,
          top: keptTop,
          bottom: keptTop + label.height,
        });
        continue;
      }
    }
    let top = highest;
    for (let box = clash(top); box; box = clash(top))
      top = box.top - gap - label.height;
    let below = false;
    if (top < margin) {
      below = true;
      top = label.y + stalk;
      for (let box = clash(top); box; box = clash(top)) top = box.bottom + gap;
      if (top + label.height > height - margin) {
        below = highest < margin;
        top = clamp(
          below ? label.y + stalk : margin,
          margin,
          height - margin - label.height
        );
      }
    }
    places[index] = {
      lift: below ? top - label.y - stalk : highest - top,
      shift: left - natural,
      below,
    };
    placed.push({ left, right, top, bottom: top + label.height });
  }
  return places;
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
