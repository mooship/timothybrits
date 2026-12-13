import { safeStorage } from "./safe-storage";

const session = safeStorage(() => sessionStorage);

/**
Increments and persists a per-`sessionStorage`-key counter, returning the
new count. Used to vary easter-egg messages (e.g. the 404 page) across
repeat interactions within a browser session.
*/
export function incrementSessionCount(key: string): number {
  const count = Number(session.get(key) ?? "0") + 1;
  session.set(key, String(count));
  return count;
}

/**
Picks the message for the nth visit (1-based). Visits past the end of the list
keep getting the last message, so the tone can escalate and then settle.
*/
export function pickMessage(visits: number, messages: readonly string[]) {
  return messages[Math.min(Math.max(visits, 1), messages.length) - 1];
}

/** The rare line on the 404 page, after the most famous disappearance in The Sims. */
export const BELLA_LINE = "Bella Goth isn't here either.";

/** About one missing page in twenty gets the rare line instead of the usual one. */
export function rareMissingLine(random: () => number): string | undefined {
  return random() < 0.05 ? BELLA_LINE : undefined;
}
