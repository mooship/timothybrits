import { Color } from "three";

/** Reads a colour token off the page, so a model follows the colour scheme. */
export function cssColour(element: Element, name: string): Color {
  return new Color(getComputedStyle(element).getPropertyValue(name).trim());
}
