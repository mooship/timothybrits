import {
  advanceSequence,
  CHEATS,
  isTypingTarget,
  KONAMI,
} from "../lib/key-sequence";
import { currentOccasion } from "../lib/occasions";
import { isPetalSeason, PETAL_PASS_SECONDS, petal } from "../lib/petals";
import { safeStorage } from "../lib/safe-storage";
import { prefersReducedMotion } from "./motion";
import { initSoundToggle, play } from "./sound";

console.log(
  "You found the console. The source is at https://github.com/mooship/timothybrits and there are a few hidden words: try typing one."
);

const still = prefersReducedMotion();
let raiseWait: MutationObserver | undefined;

/**
Raises the island if it is flat, then sends `event` to the stage once the 3D
model is up, and calls `then` after it. Does nothing where the map has no 3D
view.
*/
function whenRaised(event: string, then?: (stage: HTMLElement) => void): void {
  const stage = document.querySelector<HTMLElement>("[data-island-stage]");
  const raise = document.querySelector<HTMLElement>("[data-island-raise]");
  if (!stage || !raise || raise.hidden) return;
  const send = () => {
    stage.dispatchEvent(new Event(event));
    then?.(stage);
  };
  if (stage.hasAttribute("data-raised")) {
    send();
    return;
  }
  if (raiseWait) return;
  const stop = () => {
    raiseWait?.disconnect();
    raiseWait = undefined;
  };
  raiseWait = new MutationObserver(() => {
    if (raise.hidden) {
      stop();
      return;
    }
    if (!stage.hasAttribute("data-raised")) return;
    stop();
    send();
  });
  raiseWait.observe(stage, { attributeFilter: ["data-raised"] });
  raiseWait.observe(raise, { attributeFilter: ["hidden"] });
  raise.click();
}

const WORDS: Record<string, () => void> = {
  2004() {
    whenRaised("island-2004", (stage) => {
      if (stage.dataset.era !== "2004") return;
      void import("./toast").then(({ say }) => say("Bloom: maximum", "2004"));
    });
  },
};
for (const [word, amount] of Object.entries(CHEATS)) {
  WORDS[word] = () => {
    void import("./simoleons").then(({ addSimoleons }) =>
      addSimoleons(amount, still)
    );
    play("coin");
  };
}

const sequences: [readonly string[], () => void][] = [
  ...Object.entries(WORDS).map(([word, run]): [string[], () => void] => [
    [...word],
    run,
  ]),
  [
    KONAMI,
    () =>
      void import("./star-map").then(({ openStarMap }) => openStarMap(still)),
  ],
];
const progress = sequences.map(() => 0);

document.addEventListener("keydown", (event) => {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.repeat ||
    isTypingTarget(event.target as HTMLElement | null)
  ) {
    return;
  }
  sequences.forEach(([keys, run], index) => {
    const next = advanceSequence(progress[index] ?? 0, event.key, keys);
    progress[index] = next < keys.length ? next : 0;
    if (next === keys.length) run();
  });
});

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

initSoundToggle();

// A holiday or the owner's birthday dresses the island; `?occasion=` previews one.
const occasion = currentOccasion(new Date(), location.search);
if (occasion) document.documentElement.dataset.occasion = occasion;

const fieldNote = document.querySelector<HTMLElement>("[data-field-note]");
if (fieldNote) {
  void import("./field-note").then(({ showFieldNote }) =>
    showFieldNote(fieldNote, occasion)
  );
}
