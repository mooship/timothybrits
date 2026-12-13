import { LEVELS, terraceTop } from "./terrain";

/**
The raised model is a stack of laser-cut layers, one for each contour level.
This is where the model's heights come from, so the layers, the crater and the
things standing on them agree at every moment of the rise.
*/

/** Island units of model height for each unit of terrain height: a 0.12 step of terrain is 0.07 of model, as it was when every layer was one thickness. */
export const RISE = 0.07 / 0.12;

/** The model's height at the top of terrace `count`, where 1 is the coast's and 0 the sea. */
export function rise(count: number): number {
  return terraceTop(count) * RISE;
}

/** Where layer `index` stands once the island has risen. */
export function layerBase(index: number): number {
  return (LEVELS[index] as number) * RISE;
}

/** How thick layer `index` is: its band of heights. */
export function layerThickness(index: number): number {
  return rise(index + 1) - layerBase(index);
}

/**
The top of terrace `count` when the island has risen by `eased` (0 to 1). The
layers slide up from a flat stack, keeping their thickness, so a layer's top
is its base, which grows with `eased`, plus its thickness.
*/
export function topAt(count: number, eased: number): number {
  return layerBase(count - 1) * eased + layerThickness(count - 1);
}

/**
The crater while the island rises: its floor rides the top of the terrace the
bowl bottoms out on, and its lip the top of the highest, `lipRise` above the
floor.
*/
export function bowlAt(
  floorTerrace: number,
  eased: number
): { floorTop: number; lipRise: number } {
  const floorTop = topAt(floorTerrace, eased);
  return { floorTop, lipRise: topAt(LEVELS.length, eased) - floorTop };
}
