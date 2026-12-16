import { currentOccasion } from "../lib/occasions";
import { isPetalSeason, PETAL_PASS_SECONDS, petal } from "../lib/petals";
import { safeStorage } from "../lib/safe-storage";
import { prefersReducedMotion } from "./motion";

console.log(
  "You found the console. The source is at https://github.com/mooship/timothybrits."
);

const still = prefersReducedMotion();
const PETALS = 14;
const PETALS_KEY = "timothybrits:petals";

const session = safeStorage(() => sessionStorage);

/** True the first time it is asked in a browser session, and when storage is off. */
function firstThisSession(key: string): boolean {
  if (session.get(key)) return false;
  session.set(key, "1");
  return true;
}

// One short fall of petals per session, gone within PETAL_PASS_SECONDS.
if (isPetalSeason(new Date()) && !still && firstThisSession(PETALS_KEY)) {
  const layer = document.createElement("div");
  layer.className = "petals no-print";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < PETALS; i++) {
    const p = petal(i, PETALS);
    const el = document.createElement("span");
    el.style.setProperty("--left", `${p.left}vw`);
    el.style.setProperty("--drift", `${p.drift}vw`);
    el.style.setProperty("--delay", `${p.delay}s`);
    el.style.setProperty("--duration", `${p.duration}s`);
    el.style.setProperty("--size", `${p.size}px`);
    layer.append(el);
  }
  document.body.append(layer);
  window.setTimeout(() => layer.remove(), PETAL_PASS_SECONDS * 1000);
}

// A holiday or the owner's birthday dresses the island; `?occasion=` previews one.
const occasion = currentOccasion(new Date(), location.search);
if (occasion) document.documentElement.dataset.occasion = occasion;

const fieldNote = document.querySelector<HTMLElement>("[data-field-note]");
if (fieldNote) {
  void import("./field-note").then(({ showFieldNote }) =>
    showFieldNote(fieldNote, occasion)
  );
}
