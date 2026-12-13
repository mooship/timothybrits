import { PAGES_KEY, recordPage } from "../lib/creature";
import { drawCreature } from "./creature";

/** Counts this page towards the footer creature's evolution and draws it. */
function evolve(): void {
  let raw: string | null = null;
  try {
    raw = recordPage(localStorage.getItem(PAGES_KEY), location.pathname);
    localStorage.setItem(PAGES_KEY, raw);
  } catch {
    // Without storage the creature stays a cell.
  }
  drawCreature(raw);
}

evolve();
