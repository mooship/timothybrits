import { nextFieldNote } from "../lib/field-notes";
import { OCCASION_LINES, type Occasion } from "../lib/occasions";

/**
Fills the home page's field note: the day's line on an occasion, otherwise a
note from the pool. Loaded only where the note is on the page.
*/
export function showFieldNote(note: HTMLElement, occasion?: Occasion): void {
  const text = note.querySelector(".field-note-text");
  if (!text) return;
  if (occasion) {
    text.textContent = OCCASION_LINES[occasion];
    note.classList.add("ready");
    return;
  }
  try {
    text.textContent = nextFieldNote(Math.random, sessionStorage);
    note.classList.add("ready");
  } catch {
    // With storage blocked the line stays empty, as it is without scripts.
  }
}
