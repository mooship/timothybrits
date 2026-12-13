import { Color } from "three";

/** Reads a colour token off the page, so a model follows the colour scheme. */
export function cssColour(element: Element, name: string): Color {
  return new Color(getComputedStyle(element).getPropertyValue(name).trim());
}

/** Registers something to dispose with the model, and hands it back. */
export type Track = <T extends { dispose(): void }>(thing: T) => T;
