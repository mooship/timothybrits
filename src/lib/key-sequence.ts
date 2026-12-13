/**
Steps a key sequence matcher. Returns the new progress through `target`: it
advances on the next expected key, and after a wrong key keeps the longest run
of recent keys that still starts the target (so up, up, up, down still counts
towards the Konami code), dropping to 0 when none does. A bare modifier key
changes nothing, so a capital letter does not break the sequence.
*/
export function advanceSequence(
  progress: number,
  key: string,
  target: readonly string[]
): number {
  if (key === "Shift") return progress;
  const lower = key.toLowerCase();
  for (let next = progress + 1; next > 0; next--) {
    const from = progress + 1 - next;
    if (
      target[next - 1] === lower &&
      target.slice(0, next - 1).every((k, i) => k === target[from + i])
    ) {
      return next;
    }
  }
  return 0;
}

/** The Konami code, as `advanceSequence` compares keys: in lower case. */
export const KONAMI = [
  "arrowup",
  "arrowup",
  "arrowdown",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowleft",
  "arrowright",
  "b",
  "a",
] as const;

/** True when keystrokes are going into a field rather than the page. */
export function isTypingTarget(
  target: { tagName?: string; isContentEditable?: boolean } | null
): boolean {
  if (!target) return false;
  return (
    target.isContentEditable === true ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName ?? "")
  );
}

/** Simoleons each cheat word adds to the balance, after The Sims. */
export const CHEATS: Readonly<Record<string, number>> = {
  rosebud: 1000,
  motherlode: 50000,
};
