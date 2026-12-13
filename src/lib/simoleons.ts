/** A Simoleon amount as the games write it, with the § sign and thousands commas. */
export function formatSimoleons(amount: number): string {
  return `§${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

/** Where a count-up from `from` to `to` stands at `t` (0 to 1), easing out. */
export function countUp(from: number, to: number, t: number): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  return Math.round(from + (to - from) * (1 - (1 - clamped) ** 3));
}
