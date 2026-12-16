/** A point on the flag: x runs from the hoist (0) to the fly (`FLAG_RATIO`), y from the bottom edge (-0.5) to the top (0.5). The flag is one unit high. */
export type Point = readonly [number, number];

/** Which token paints a layer, from the field up to the triangle against the pole. */
export type FlagRole = "top" | "bottom" | "fringe" | "band" | "edge" | "hoist";

export interface FlagLayer {
  role: FlagRole;
  polygons: readonly (readonly Point[])[];
}

/** Three units wide to two high. */
export const FLAG_RATIO = 1.5;

const HALF = 0.5;
/** Where the two arms of the Y meet, along the middle of the flag. */
const JOIN = 0.6;
/** Half the height of the green band, and of the white fringe around it. */
const BAND = 0.1;
const FRINGE = 1 / 6;

/** Cuts a polygon to the cloth, one edge of the rectangle at a time (Sutherland-Hodgman). */
function clip(polygon: readonly Point[]): Point[] {
  const edges: [(p: Point) => number, number][] = [
    [([x]) => x, 0],
    [([x]) => FLAG_RATIO - x, 0],
    [([, y]) => y + HALF, 0],
    [([, y]) => HALF - y, 0],
  ];
  let out: Point[] = [...polygon];
  for (const [inside] of edges) {
    const input = out;
    out = [];
    input.forEach((current, i) => {
      const previous = input[(i + input.length - 1) % input.length] as Point;
      const a = inside(previous);
      const b = inside(current);
      if (a >= 0 !== b >= 0) {
        const t = a / (a - b);
        out.push([
          previous[0] + t * (current[0] - previous[0]),
          previous[1] + t * (current[1] - previous[1]),
        ]);
      }
      if (b >= 0) out.push(current);
    });
  }
  return out;
}

/** The Y of the given half height as three polygons: both arms and the bar to the fly. */
function y(half: number): Point[][] {
  const arm = (side: 1 | -1): Point[] => {
    const at = (x: number) => side * HALF * (1 - x / JOIN);
    return [
      [-0.2, at(-0.2) + side * half],
      [JOIN, side * half],
      [JOIN, -side * half],
      [-0.2, at(-0.2) - side * half],
    ];
  };
  return [
    arm(1),
    arm(-1),
    [
      [JOIN, half],
      [FLAG_RATIO + 0.1, half],
      [FLAG_RATIO + 0.1, -half],
      [JOIN, -half],
    ],
  ];
}

/** A triangle against the pole whose point lies on the middle line. */
const wedge = (spread: number, reach: number): Point[] => [
  [0, spread],
  [reach, 0],
  [0, -spread],
];

/** The flag as flat layers, painted in order. Each polygon is already cut to the cloth, so nothing hangs over an edge. */
export function flagLayers(): FlagLayer[] {
  const rect = (low: number, high: number): Point[] => [
    [0, low],
    [FLAG_RATIO, low],
    [FLAG_RATIO, high],
    [0, high],
  ];
  const layer = (role: FlagRole, polygons: Point[][]): FlagLayer => ({
    role,
    polygons: polygons.map(clip),
  });
  return [
    layer("top", [rect(0, HALF)]),
    layer("bottom", [rect(-HALF, 0)]),
    layer("fringe", y(FRINGE)),
    layer("band", y(BAND)),
    layer("edge", [wedge(HALF - 0.1, JOIN - 0.12)]),
    layer("hoist", [wedge(HALF - 0.2, JOIN - 0.217)]),
  ];
}

/** How long the summit flag waits at the foot of its pole while the island rises (`RAISE_MS` in island-3d.ts), in seconds. */
export const HOIST_DELAY = 1.1;
/** How long the summit flag takes to climb its pole, in seconds. */
export const HOIST_SECONDS = 3;

/** How far up its pole the flag is, `seconds` after the island begins to rise: 0 at the foot, 1 at the top. */
export function hoisted(seconds: number): number {
  const t = Math.min(1, Math.max(0, (seconds - HOIST_DELAY) / HOIST_SECONDS));
  return 1 - (1 - t) ** 3;
}
