/** 0 below `from`, 1 above `to`, and an ease between (slow at both ends). */
export function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** `smoothstep` over 0 to 1. */
export function smooth(t: number): number {
  return smoothstep(0, 1, t);
}
