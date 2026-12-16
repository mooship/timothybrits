import type { Point } from "./geometry";

export type LandmarkIcon =
  | "lighthouse"
  | "library"
  | "workshop"
  | "observatory"
  | "camp"
  | "ruins"
  | "house"
  | "keep"
  | "greenhouse"
  | "signpost";

/** Where a landmark stands and what is drawn there. */
interface SpotData {
  id: string;
  name: string;
  icon: LandmarkIcon;
  x: number;
  y: number;
}

/** A landmark whose name plate links to a page of the site. */
interface PlaceData extends SpotData {
  /** The page it opens, in a word or two. */
  label: string;
  /** One line for the list under the map. */
  blurb: string;
  /** One or two words for the plate on a phone, where the full plate won't fit. */
  short: string;
  href: string;
  /** Which side of the pictogram the name plate sits on. */
  side: LabelSide;
}

/** A landmark on the island: drawn on the map and built in 3D, with or without a plate. */
export interface Landmark extends SpotData {
  id: LandmarkId;
}

/** A landmark with a name plate: one page of the site. */
export interface Place extends PlaceData {
  id: LandmarkId;
}

/** Each landmark's pictogram on a 24-unit grid centred on 0, drawn as strokes. */
export const LANDMARK_ICONS: Readonly<Record<LandmarkIcon, readonly string[]>> =
  {
    lighthouse: [
      "M-5 9L-3-7H3L5 9Z",
      "M-4-12H4V-7H-4Z",
      "M-5-12L0-17L5-12Z",
      "M-4.2 1H4.2",
    ],
    library: [
      "M-10 9H10V6H-10Z",
      "M-10-3L0-10L10-3Z",
      "M-6-3V6M-2-3V6M2-3V6M6-3V6",
    ],
    workshop: ["M-10 9V-2L-4-8V-2L2-8V-2L8-8V9Z", "M-2 9V3H3V9"],
    observatory: ["M-9 9V1H9V9Z", "M-8 1A8 8 0 0 1 8 1", "M1-5L7-11"],
    camp: ["M-10 9L0-7L10 9Z", "M-3 9L0 2L3 9", "M0-7V-14L5-12L0-10"],
    ruins: [
      "M-9 9V-6H-5V9Z",
      "M-2 9V0L0 2L2-1V9Z",
      "M5 9V-9H9V9Z",
      "M-11-6H-3",
    ],
    house: ["M-9 9V-1H9V9Z", "M-11-1L0-9L11-1", "M-2 9V3H2V9"],
    keep: ["M-7 9V-8H-4V-5H-1V-8H2V-5H5V-8H7V9Z", "M-2 9V3A2 2 0 0 1 2 3V9"],
    greenhouse: ["M-10 9V0A10 8 0 0 1 10 0V9Z", "M-4-6V9M4-6V9M-10 3H10"],
    signpost: [
      "M-1 9V-13",
      "M-9-11H6L9-8L6-5H-9Z",
      "M8-2H-6L-9 1L-6 4H8Z",
      "M-5 9H3",
    ],
  };

type LabelSide = "below" | "above" | "right" | "left";

const DATA = [
  {
    id: "harbour",
    name: "The harbour",
    label: "Work",
    blurb: "Where I've worked, what I can do and how to reach me.",
    short: "Work",
    href: "/work",
    icon: "lighthouse",
    x: -0.7,
    y: 0.25,
    side: "right",
  },
  {
    id: "library",
    name: "The library",
    label: "Writing",
    blurb: "The blog: maps, games, books and whatever else won't leave me be.",
    short: "Writing",
    href: "/blog",
    icon: "library",
    x: -0.34,
    y: -0.27,
    side: "right",
  },
  {
    id: "workshop",
    name: "The workshop",
    label: "Projects",
    blurb: "MapCairn and geolint, my open-source mapping tools.",
    short: "Projects",
    href: "/projects",
    icon: "workshop",
    x: -0.39,
    y: -0.1,
    side: "below",
  },
  {
    id: "ruins",
    name: "The ruins",
    label: "Shelf",
    blurb: "My favourite books, shows and games, and the garden.",
    short: "Shelf",
    href: "/shelf",
    icon: "ruins",
    x: 0.49,
    y: -0.23,
    side: "below",
  },
  {
    id: "observatory",
    name: "The observatory",
    icon: "observatory",
    x: 0.33,
    y: -0.25,
  },
  {
    id: "camp",
    name: "Base camp",
    label: "Now",
    blurb: "What I'm doing, reading and playing at the moment.",
    short: "Now",
    href: "/now",
    icon: "camp",
    x: -0.29,
    y: -0.45,
    side: "right",
  },
  {
    id: "house",
    name: "The house",
    label: "Uses",
    blurb: "The laptop, editor, terminal and network tools I use.",
    short: "Uses",
    href: "/uses",
    icon: "house",
    x: 0.22,
    y: 0.39,
    side: "left",
  },
  {
    id: "keep",
    name: "The keep",
    label: "Colophon",
    blurb: "How this site is built, written and designed.",
    short: "Colophon",
    href: "/colophon",
    icon: "keep",
    x: 0.73,
    y: 0.09,
    side: "left",
  },
  {
    id: "greenhouse",
    name: "The greenhouse",
    label: "Notes",
    blurb: "Short notes, for things too small for a post.",
    short: "Notes",
    href: "/notes",
    icon: "greenhouse",
    x: -0.29,
    y: 0.21,
    side: "right",
  },
  {
    id: "signpost",
    name: "The signpost",
    label: "Links",
    blurb: "Sites I like elsewhere, and a button for linking to this one.",
    short: "Links",
    href: "/links",
    icon: "signpost",
    x: -0.22,
    y: -0.1,
    side: "right",
  },
] as const satisfies readonly (SpotData | PlaceData)[];

/** The id of every landmark, so a place named by id breaks the type check when it is renamed. */
export type LandmarkId = (typeof DATA)[number]["id"];

/** Every landmark, the drawings without a plate included. */
export const LANDMARKS: readonly (Landmark | Place)[] = DATA;

function isPlace(landmark: Landmark | Place): landmark is Place {
  return "href" in landmark;
}

/** The landmarks with a name plate, one for each page the island opens, in drawn order. */
export const PLACES: readonly Place[] = LANDMARKS.filter(isPlace);

/** Where each of the given landmarks stands. */
export function landmarkPoints(ids: readonly LandmarkId[]): Point[] {
  return LANDMARKS.filter(({ id }) => ids.includes(id)).map(({ x, y }) => [
    x,
    y,
  ]);
}

/**
What a plate's link is called on a wide map: the place and what it opens, such
as "The harbour, Work". On a phone the plate shows only its short word, and
that word is its name, so speech input matches what is on screen (WCAG 2.5.3).
*/
export function plateName({
  name,
  label,
}: Pick<Place, "name" | "label">): string {
  return `${name}, ${label}`;
}

/** The place for a page, or for the page a post or note sits under. */
export function pageLandmarks(pathname: string): Place[] {
  const path = pathname.replace(/\/+$/, "") || "/";
  return PLACES.filter(
    ({ href }) => path === href || path.startsWith(`${href}/`)
  );
}
