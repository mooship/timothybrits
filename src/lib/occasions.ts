/** The days the island marks, each with a line for the home page's field note. */
export type Occasion =
  | "lunar-new-year"
  | "birthday"
  | "freedom-day"
  | "youth-day"
  | "arbor-week"
  | "heritage-day"
  | "reconciliation-day"
  | "christmas";

/** What the field note says on each day, instead of a joke. */
export const OCCASION_LINES: Readonly<Record<Occasion, string>> = {
  "lunar-new-year": "Happy Lunar New Year. The lanterns are up on the island.",
  birthday: "It's my birthday today.",
  "freedom-day": "Happy Freedom Day, South Africa.",
  "youth-day": "Youth Day: for the students of Soweto who stood up in 1976.",
  "arbor-week": "It's Arbor Week. There's a new tree by the greenhouse.",
  "heritage-day": "Happy Heritage Day. The fire's lit for a braai.",
  "reconciliation-day": "Today is the Day of Reconciliation.",
  christmas: "Merry Christmas from a hot summer in Pretoria.",
};

/**
Lunar New Year's day in China, by year. The date moves, so it is listed:
checked against travelchinaguide.com, farmersalmanac.com, qppstudio.net and
herongyang.com in December 2026. A test fails before the list runs out.
*/
export const LUNAR_NEW_YEAR: Readonly<Record<number, string>> = {
  2027: "02-06",
  2028: "01-26",
  2029: "02-13",
  2030: "02-03",
  2031: "01-23",
  2032: "02-11",
  2033: "01-31",
  2034: "02-19",
  2035: "02-08",
  2036: "01-28",
};

/**
The fixed days, as month and day. Arbor Week runs from the 1st to the 7th of
September and Christmas from the 24th to the 26th of December.
*/
const FIXED: readonly [string, Occasion][] = [
  ["03-26", "birthday"],
  ["04-27", "freedom-day"],
  ["06-16", "youth-day"],
  ["09-01", "arbor-week"],
  ["09-02", "arbor-week"],
  ["09-03", "arbor-week"],
  ["09-04", "arbor-week"],
  ["09-05", "arbor-week"],
  ["09-06", "arbor-week"],
  ["09-07", "arbor-week"],
  ["09-24", "heritage-day"],
  ["12-16", "reconciliation-day"],
  ["12-24", "christmas"],
  ["12-25", "christmas"],
  ["12-26", "christmas"],
];

/** South Africa keeps UTC+2 all year, so Pretoria's day needs no time zone data. */
const PRETORIA_OFFSET_MS = 2 * 60 * 60 * 1000;

/** The year and the month and day ("MM-DD") in Pretoria at `date`. */
export function pretoriaDay(date: Date): { year: number; day: string } {
  const local = new Date(date.getTime() + PRETORIA_OFFSET_MS);
  const month = String(local.getUTCMonth() + 1).padStart(2, "0");
  const day = String(local.getUTCDate()).padStart(2, "0");
  return { year: local.getUTCFullYear(), day: `${month}-${day}` };
}

/** The occasion on `date` in Pretoria, or undefined on an ordinary day. */
export function occasionOn(date: Date): Occasion | undefined {
  const { year, day } = pretoriaDay(date);
  if (LUNAR_NEW_YEAR[year] === day) return "lunar-new-year";
  return FIXED.find(([fixed]) => fixed === day)?.[1];
}

function isOccasion(value: string): value is Occasion {
  return Object.hasOwn(OCCASION_LINES, value);
}

/**
The occasion to show: `?occasion=<name>` in `search` previews one on any day,
`?occasion=none` shows none, and otherwise it is the day's own.
*/
export function currentOccasion(
  date: Date,
  search: string
): Occasion | undefined {
  const asked = new URLSearchParams(search).get("occasion");
  if (asked === "none") return undefined;
  if (asked && isOccasion(asked)) return asked;
  return occasionOn(date);
}
