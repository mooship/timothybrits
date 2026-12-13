import {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineLoop,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  Shape,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { nestRings, traceContours } from "../lib/contours";
import { FLOWS } from "../lib/flows";
import type { Point, Vec3 } from "../lib/geometry";
import {
  BOAT_ROUTE,
  type Box,
  boatAt,
  footprint,
  occluded,
  placeLabels,
  terraceLookup,
} from "../lib/island-life";
import {
  LANDMARKS,
  type LandmarkIcon,
  type LandmarkId,
  landmarkPoints,
} from "../lib/landmarks";
import { bowlAt, layerBase, layerThickness, rise, topAt } from "../lib/layers";
import {
  FIELD_HEIGHTS,
  GROWS_NEAR,
  PAN_HEIGHTS,
  scatterSpots,
  TUFT_HEIGHTS,
} from "../lib/scatter";
import { daylight, glintPoint, sunDirection, sunFor } from "../lib/sun";
import {
  countdown,
  firstDelay,
  nextGap,
  planSurfacing,
  SURFACING,
  type Surfacing,
  stillPose,
  whalePose,
} from "../lib/surfacing";
import {
  BOARD,
  craterLip,
  heightAt,
  LEVELS,
  onBoard,
  SUMMIT,
  terraceAt,
} from "../lib/terrain";
import {
  buildBoat,
  buildCrater,
  buildCreature,
  buildFlare,
  buildFlows,
  buildPatches,
  buildTrees,
  buildTufts,
  buildWater,
} from "./island-terrain";

/** One string for each entry of a tuple, no more and no fewer. */
type OnePerLevel<T extends readonly unknown[]> = {
  readonly [K in keyof T]: string;
};

/**
The raised island's colour for each contour layer, from the coast to the
summit, as token names in tokens.css. The flat map keeps its survey tints. The
type check fails if the list and `LEVELS` differ in length.
*/
const TERRAIN_LAYERS = [
  "--terrain-1",
  "--terrain-2",
  "--terrain-2",
  "--terrain-3",
  "--terrain-4",
  "--terrain-5",
  "--terrain-6",
  "--terrain-7",
  "--terrain-8",
  "--terrain-9",
  "--terrain-10",
] as const satisfies OnePerLevel<typeof LEVELS>;

const RAISE_MS = 1100;
/** With a mouse, the model turns by itself this long after it rises, then rests until dragged. */
const AUTO_ROTATE_MS = 15000;
const CAMERA_START: Vec3 = [0.2, 1.55, 2.05];
/** The low sun sits where, from the starting view, it glints off the open water at the back left. */
const BACKLIGHT = sunFor(CAMERA_START, [-0.5, -0.35]);
/** What the house's spinning marker is called in the scene, so the loop can find it again. */
const MARKER_NAME = "marker";
/** The lens flare stays this far inside the board's edge. */
const GLINT_INSET = 0.02;
const TREES = 5;
const TUFTS = 16;
const PANS = 3;
const FIELDS = 9;
const COTTAGES = 11;
/** Where the boat sits when motion is reduced: off the front of the island, in view. */
const BOAT_REST = 0.3;
/** With only the boat moving, frames come this far apart: it moves less than a pixel between them. */
const DRIFT_MS = 100;
/** With motion reduced, the creature shows one still shape for this long. */
const STILL_SECONDS = 6;
/** How often the light catches up with the sun over Pretoria. */
const DAYLIGHT_MS = 5 * 60 * 1000;
/** The stalk under each label in the raised view, in pixels, before any lift. */
/** A raised plate's stalk in pixels, shorter on a phone, and the space kept between plates and inside the canvas's edges. */
const STALK = 12;
const PHONE_STALK = 8;
const PHONE_WIDTH = 480;
const LABEL_GAP = 4;
const DEGREE = Math.PI / 180;

/** Reads a colour token off the page, so the model follows the scheme. */
function token(element: Element, name: string): Color {
  return new Color(getComputedStyle(element).getPropertyValue(name).trim());
}

/**
A ring as a smooth shape: the same midpoint curves as the flat map. The shape
lives in x and y, then the layer is turned so y becomes depth (z).
*/
function ringShape(
  ring: readonly Point[],
  holes: readonly (readonly Point[])[] = []
): Shape {
  const shape = new Shape();
  for (const hole of holes) shape.holes.push(ringShape(hole));
  const at = (i: number) => ring[i % ring.length] as Point;
  const mid = (a: Point, b: Point): Point => [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ];
  const start = mid(at(0), at(1));
  shape.moveTo(start[0], start[1]);
  for (let i = 1; i <= ring.length; i++) {
    const control = at(i);
    const end = mid(at(i), at(i + 1));
    shape.quadraticCurveTo(control[0], control[1], end[0], end[1]);
  }
  return shape;
}

function ringLine(
  ring: readonly Point[],
  y: number,
  material: LineBasicMaterial
): LineLoop {
  const points = ringShape(ring)
    .getSpacedPoints(Math.max(24, ring.length * 2))
    .map((p) => new Vector3(p.x, y, p.y));
  return new LineLoop(new BufferGeometry().setFromPoints(points), material);
}

/** The materials the landmark models are made of, one per token. */
interface Kit {
  wall: Material;
  /** The three pastel washes the houses are painted in, besides the whitewash. */
  washes: readonly [Material, Material, Material];
  roof: Material;
  stone: Material;
  glass: Material;
  window: Material;
  band: Material;
  lamp: Material;
  wood: Material;
  pin: Material;
  gem: Material;
  leaf: Material;
}

/** Half the width of the widest model, in island units: the ground under this circle sets where it stands. */
const S = 0.016;
const FOOTPRINT = S * 3.4;
/** How far a model's base sits into the ground, so its faces never share a plane with the terrain. */
const SINK = 0.0006;

/**
A small coloured model for each landmark, so the place reads at a glance:
a striped lighthouse, a library with columns, a workshop with a chimney, a
domed observatory with its telescope out, a tent by a campfire, broken
columns, a house under the marker, a keep with a flag and a glasshouse with
its beds. Houses are whitewashed or in a pastel wash, under tiled roofs. The model stands at y = 0 and faces the front of the board (+z).
*/
function building(icon: LandmarkIcon, kit: Kit): Group {
  const group = new Group();
  const add = (
    geometry: BufferGeometry,
    material: Material,
    x = 0,
    y = 0,
    z = 0
  ) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number) =>
    new BoxGeometry(S * w, S * h, S * d);
  const post = (r: number, h: number, sides = 8) =>
    new CylinderGeometry(S * r, S * r, S * h, sides);
  const gable = (w: number, h: number, d: number) =>
    new ConeGeometry(S * 0.71, S * h, 4, 1).rotateY(Math.PI / 4).scale(w, 1, d);
  switch (icon) {
    case "lighthouse":
      add(
        new CylinderGeometry(S * 1.25, S * 1.9, S * 8, 12),
        kit.wall,
        0,
        S * 4
      );
      // Each red band hugs the tapering tower, a hair proud of it.
      for (const y of [2.2, 5.2]) {
        const radius = (h: number) => 1.95 - (0.65 * h) / 8;
        add(
          new CylinderGeometry(
            S * radius(y + 0.6),
            S * radius(y - 0.6),
            S * 1.2,
            12
          ),
          kit.band,
          0,
          S * y
        );
      }
      add(post(1.9, 0.3, 12), kit.stone, 0, S * 8.15);
      add(post(1.05, 1.4, 10), kit.lamp, 0, S * 9);
      add(new ConeGeometry(S * 1.4, S * 1.4, 12), kit.band, 0, S * 10.4);
      add(box(2.4, 1.8, 2), kit.wall, S * 2.6, S * 0.9, S * 0.4);
      add(gable(2.8, 1, 2.4), kit.roof, S * 2.6, S * 2.3, S * 0.4);
      break;
    case "library":
      add(box(7.4, 0.5, 4.8), kit.stone, 0, S * 0.25);
      add(box(6.6, 3, 3.6), kit.washes[0], 0, S * 2, -S * 0.3);
      for (const x of [-2.6, -0.9, 0.9, 2.6]) {
        add(post(0.32, 2.8), kit.stone, S * x, S * 1.9, S * 1.9);
      }
      add(box(6.8, 0.4, 4.6), kit.stone, 0, S * 3.5, S * 0.1);
      add(gable(7.2, 1.6, 4.8), kit.roof, 0, S * 4.5, S * 0.1);
      add(box(1, 1.2, 0.1), kit.window, -S * 1.8, S * 2, S * 1.52);
      add(box(1, 1.2, 0.1), kit.window, S * 1.8, S * 2, S * 1.52);
      break;
    case "workshop":
      add(box(6, 3, 4), kit.washes[1], 0, S * 1.5);
      add(gable(6.6, 1.8, 4.6), kit.roof, 0, S * 3.9);
      add(box(1, 3.4, 1), kit.stone, S * 2, S * 3.9, -S * 1);
      add(box(2, 2.2, 0.15), kit.wood, -S * 1, S * 1.1, S * 2.02);
      add(box(1.2, 1, 0.1), kit.window, S * 1.7, S * 1.8, S * 2.02);
      break;
    case "observatory": {
      add(post(2.7, 2.6, 18), kit.wall, 0, S * 1.3);
      add(
        new SphereGeometry(S * 2.6, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
        kit.stone,
        0,
        S * 2.6
      );
      const scope = add(post(0.42, 3.6, 10), kit.pin, 0, S * 4.4, S * 1.1);
      scope.rotation.x = 0.7;
      add(box(1.1, 1.8, 0.15), kit.wood, 0, S * 0.9, S * 2.7);
      break;
    }
    case "camp":
      add(
        new ConeGeometry(S * 2.6, S * 3.2, 4).rotateY(Math.PI / 4),
        kit.band,
        -S * 0.8,
        S * 1.6
      );
      add(post(0.18, 6, 5), kit.wood, S * 2.6, S * 3);
      add(box(1.8, 1.1, 0.12), kit.pin, S * 3.5, S * 5.4);
      add(
        new ConeGeometry(S * 0.55, S * 0.9, 6),
        kit.lamp,
        S * 1.4,
        S * 0.45,
        S * 2.2
      );
      for (const turn of [0.4, -0.5]) {
        add(post(0.22, 2, 6), kit.wood, S * 1.4, S * 0.2, S * 2.2).rotation.set(
          Math.PI / 2,
          0,
          turn
        );
      }
      break;
    case "ruins":
      add(box(6.6, 0.6, 3.6), kit.stone, 0, S * 0.3);
      add(post(0.75, 5.4), kit.stone, -S * 2.4, S * 3.3);
      add(post(0.75, 2.2), kit.stone, 0, S * 1.7);
      add(post(0.75, 6.2), kit.stone, S * 2.4, S * 3.7);
      add(box(4.2, 0.8, 1.6), kit.stone, -S * 1.2, S * 6.4);
      add(post(0.75, 3.6), kit.stone, S * 0.4, S * 1.35, S * 2.6).rotation.z =
        Math.PI / 2;
      break;
    case "house": {
      add(box(4.4, 3, 3.6), kit.washes[2], 0, S * 1.5);
      add(gable(4.9, 2, 4.1), kit.roof, 0, S * 4);
      add(box(0.9, 1.8, 0.12), kit.wood, 0, S * 0.9, S * 1.82);
      add(box(0.9, 0.9, 0.1), kit.window, -S * 1.4, S * 1.7, S * 1.82);
      add(box(0.9, 0.9, 0.1), kit.window, S * 1.4, S * 1.7, S * 1.82);
      add(box(0.7, 2, 0.7), kit.stone, S * 1.3, S * 4.4, -S * 0.8);
      const marker = new Group();
      marker.name = MARKER_NAME;
      marker.position.y = S * 7;
      marker.add(
        add(new ConeGeometry(S * 0.9, S * 1.6, 4), kit.gem, 0, S * 0.8),
        add(
          new ConeGeometry(S * 0.9, S * 1.6, 4).rotateX(Math.PI),
          kit.gem,
          0,
          -S * 0.8
        )
      );
      group.add(marker);
      break;
    }
    case "keep":
      add(box(4, 6, 4), kit.stone, 0, S * 3);
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        add(box(1.1, 1.2, 1.1), kit.stone, x * S * 1.45, S * 6.6, z * S * 1.45);
      }
      add(box(0.9, 1.6, 0.12), kit.wood, 0, S * 0.8, S * 2.02);
      add(post(0.14, 3.4, 5), kit.wood, 0, S * 7.7);
      add(box(1.6, 1, 0.1), kit.pin, S * 0.8, S * 8.8);
      break;
    case "greenhouse":
      add(
        new CylinderGeometry(
          S * 2.2,
          S * 2.2,
          S * 5.4,
          12,
          1,
          false,
          0,
          Math.PI
        ).rotateZ(Math.PI / 2),
        kit.glass
      );
      for (const x of [-2.7, -0.9, 0.9, 2.7]) {
        add(
          new CylinderGeometry(
            S * 2.25,
            S * 2.25,
            S * 0.15,
            12,
            1,
            true,
            0,
            Math.PI
          ).rotateZ(Math.PI / 2),
          kit.wall,
          S * x
        );
      }
      for (const x of [-1.6, 1.6]) {
        add(box(2.4, 0.5, 1.1), kit.wood, S * x, S * 0.25, S * 3);
        add(box(2.2, 0.3, 0.9), kit.leaf, S * x, S * 0.6, S * 3);
      }
      break;
  }
  return group;
}

const COTTAGE_WALL = new BoxGeometry(S * 2.8, S * 2.1, S * 2.4).translate(
  0,
  S * 1.05,
  0
);
const COTTAGE_ROOF = new ConeGeometry(S * 1.9, S * 0.8, 4, 1)
  .rotateY(Math.PI / 4)
  .scale(1, 1, 0.86)
  .translate(0, S * 2.5, 0);

/** A small house in a wash, under a tiled hip roof, turned to face a different way each time. */
function cottage(wash: Material, roof: Material, index: number): Group {
  const group = new Group();
  for (const [geometry, material] of [
    [COTTAGE_WALL, wash],
    [COTTAGE_ROOF, roof],
  ] as const) {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.rotation.y = index * 1.3;
  return group;
}

/**
Raises the island in 3D inside the map's frame: one laser-cut layer per
contour level, like a survey model on a desk. Returns a function that puts the
flat map back. The labels over the map follow their landmarks around.

Frames are drawn only while something moves: the rise, the turn for its first
AUTO_ROTATE_MS, a drag and its easing out. Off screen nothing is drawn at all.
*/
export function raiseIsland(stage: HTMLElement): () => void {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "island-canvas";
  canvas.setAttribute("aria-hidden", "true");
  stage.prepend(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.background = token(stage, "--paper");
  const camera = new PerspectiveCamera(30, 1, 0.4, 12);
  camera.position.set(...CAMERA_START);

  const sky = new HemisphereLight(0xffffff, token(stage, "--land-11"), 1.1);
  scene.add(sky);
  const ambient = new AmbientLight(0xffffff, 0.35);
  scene.add(ambient);
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -1.3;
  sun.shadow.camera.right = 1.3;
  sun.shadow.camera.top = 1.3;
  sun.shadow.camera.bottom = -1.3;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  scene.add(sun);
  const moon = new DirectionalLight(token(stage, "--light-night"), 0);
  moon.position.set(...sunDirection(50 * DEGREE, 30 * DEGREE));
  scene.add(moon);
  // The "2004" egg's low, warm sun behind the island: no shadows, just the glint on the water and a rim on the hills.
  const sunColour = token(stage, "--light-day");
  const backlight = new DirectionalLight(sunColour, 2.4);
  backlight.visible = false;
  backlight.position.set(BACKLIGHT[0] * 3, BACKLIGHT[1] * 3, BACKLIGHT[2] * 3);
  scene.add(backlight);

  const model = new Group();
  scene.add(model);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(thing: T) => {
    disposables.push(thing);
    return thing;
  };

  const board = new Mesh(
    track(new BoxGeometry(BOARD.width, 0.04, BOARD.depth)),
    track(
      new MeshStandardMaterial({
        color: token(stage, "--shore-deep"),
        roughness: 0.9,
      })
    )
  );
  board.position.y = -0.02;
  board.receiveShadow = true;
  model.add(board);

  const water = buildWater({
    shallow: token(stage, "--shore-shallow"),
    deep: token(stage, "--shore-deep"),
    surf: token(stage, "--shore-foam"),
    sun: sunColour,
  });
  track(water.swell);
  track(water.shore);
  track(water.mesh.material as { dispose(): void });
  model.add(water.mesh);

  const contourInk = track(
    new LineBasicMaterial({ color: token(stage, "--contour-ink") })
  );
  const layers: Group[] = [];
  const faces: Material[] = [];
  LEVELS.forEach((level, index) => {
    const layer = new Group();
    const material = track(
      new MeshStandardMaterial({
        color: token(stage, TERRAIN_LAYERS[index] as string),
        roughness: 0.95,
        flatShading: true,
      })
    );
    faces.push(material);
    for (const { outline: ring, holes } of nestRings(
      traceContours(level, 90)
    )) {
      const geometry = track(
        new ExtrudeGeometry(ringShape(ring, holes), {
          depth: layerThickness(index),
          bevelEnabled: false,
          curveSegments: 3,
        })
      );
      geometry.rotateX(Math.PI / 2);
      geometry.translate(0, layerThickness(index), 0);
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      layer.add(mesh);
      for (const line of [ring, ...holes])
        layer.add(ringLine(line, layerThickness(index) + 0.0005, contourInk));
    }
    layer.position.y = layerBase(index);
    layers.push(layer);
    model.add(layer);
  });

  const matte = (name: string, roughness = 0.85, flatShading = true) =>
    track(
      new MeshStandardMaterial({
        color: token(stage, name),
        roughness,
        flatShading,
      })
    );
  const lampColour = token(stage, "--model-lamp");
  const glow = (name: string) =>
    track(
      new MeshStandardMaterial({
        color: token(stage, name),
        emissive: lampColour,
        emissiveIntensity: 0,
        roughness: 0.5,
      })
    );
  const lamp = glow("--model-lamp");
  const panes = glow("--model-glass");
  const kit: Kit = {
    wall: matte("--model-wall"),
    washes: [
      matte("--model-wash-1"),
      matte("--model-wash-2"),
      matte("--model-wash-3"),
    ],
    roof: matte("--model-roof"),
    stone: matte("--model-stone", 0.95),
    glass: track(
      new MeshStandardMaterial({
        color: token(stage, "--model-glass"),
        roughness: 0.2,
        transparent: true,
        opacity: 0.75,
      })
    ),
    window: panes,
    band: matte("--model-band"),
    lamp,
    wood: matte("--tree-trunk", 0.9),
    pin: matte("--pin", 0.6, false),
    gem: matte("--marker", 0.4, false),
    leaf: matte("--tuft-leaf"),
  };
  /** Where each model's base sits, and the top of each landmark, where its label's stalk ends. */
  const anchors = new Map<string, Vector3>();
  const tops = new Map<string, Vector3>();
  const buildings = new Map<string, Object3D>();
  const size = new Box3();
  for (const landmark of LANDMARKS) {
    const { low, high } = footprint(landmark.x, landmark.y, FOOTPRINT);
    const base = rise(high);
    const house = building(landmark.icon, kit);
    // On a terrace edge the model stands on the higher step, on a retaining wall of that step's own colour down to the lower one.
    if (high > low) {
      const drop = rise(high) - rise(low);
      // Sunk below the step's top and into the lower step, so no face of the plinth shares a plane with the terrain.
      const depth = drop + 2 * SINK;
      const plinth = new Mesh(
        new CylinderGeometry(FOOTPRINT * 0.95, FOOTPRINT, depth, 14),
        faces[high - 1] ?? kit.stone
      );
      plinth.position.y = -drop / 2 - SINK;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      house.add(plinth);
    }
    size.setFromObject(house);
    house.position.set(landmark.x, base - SINK, landmark.y);
    buildings.set(landmark.id, house);
    model.add(house);
    anchors.set(landmark.id, new Vector3(landmark.x, base, landmark.y));
    tops.set(
      landmark.id,
      new Vector3(landmark.x, base + size.max.y + 0.006, landmark.y)
    );
  }

  const plant = (id: string, tree: Object3D, [x, z]: Point) => {
    const { high } = footprint(x, z, 0.012);
    tree.position.set(x, rise(high), z);
    buildings.set(id, tree);
    anchors.set(id, new Vector3(x, rise(high), z));
    model.add(tree);
  };
  const stand = (id: LandmarkId) => buildings.get(id);
  const trunk = matte("--tree-trunk", 0.9);
  const spots = scatterSpots(landmarkPoints(GROWS_NEAR.trees), TREES);
  const grove = track(buildTrees(spots, trunk, matte("--tree-leaf", 0.85)));
  spots.forEach((spot, index) => {
    const tree = grove.trees[index];
    if (tree) plant(`tree-${index}`, tree, spot);
  });
  const tuftSpots = scatterSpots(landmarkPoints(GROWS_NEAR.tufts), TUFTS, {
    heights: TUFT_HEIGHTS,
    avoid: spots,
    gap: 0.03,
  });
  const scrub = track(buildTufts(tuftSpots, matte("--tuft-leaf", 0.9)));
  tuftSpots.forEach((spot, index) => {
    const tuft = scrub.tufts[index];
    if (tuft) plant(`tuft-${index}`, tuft, spot);
  });
  /** Spots on level ground only: a pan or a house over a terrace edge would hang in the air. */
  const level = (found: Point[], count: number, radius: number) =>
    found
      .filter(([x, z]) => {
        const { low, high } = footprint(x, z, radius);
        return low === high;
      })
      .slice(0, count);
  const panSpots = level(
    scatterSpots(landmarkPoints(GROWS_NEAR.pans), PANS * 6, {
      heights: PAN_HEIGHTS,
      gap: 0.09,
    }),
    PANS,
    0.022
  );
  const pans = track(
    buildPatches(panSpots, matte("--terrain-pan", 0.7, false), [0.04, 0.024])
  );
  panSpots.forEach((spot, index) => {
    const pan = pans.patches[index];
    if (pan) plant(`pan-${index}`, pan, spot);
  });
  const fieldSpots = level(
    scatterSpots(landmarkPoints(GROWS_NEAR.fields), FIELDS * 5, {
      heights: FIELD_HEIGHTS,
      gap: 0.075,
    }),
    FIELDS,
    0.03
  );
  const fields = track(
    buildPatches(
      fieldSpots,
      matte("--terrain-field", 0.95, false),
      [0.07, 0.04]
    )
  );
  fieldSpots.forEach((spot, index) => {
    const field = fields.patches[index];
    if (field) plant(`field-${index}`, field, spot);
  });
  const floorTerrace = terraceAt(heightAt(...SUMMIT));
  const bowlDepth = rise(LEVELS.length) - rise(floorTerrace);
  const hollow = track(
    buildCrater(
      track(
        new MeshStandardMaterial({
          color: token(stage, "--terrain-rim"),
          roughness: 0.95,
          flatShading: true,
          side: DoubleSide,
        })
      ),
      matte("--terrain-hollow", 1),
      {
        lip: craterLip(),
        drop: bowlDepth,
      }
    )
  );
  hollow.crater.position.x = SUMMIT[0];
  hollow.crater.position.z = SUMMIT[1];
  model.add(hollow.crater);
  const rock = track(
    buildFlows(
      FLOWS,
      track(
        new MeshStandardMaterial({
          color: token(stage, "--terrain-flow"),
          roughness: 0.95,
          flatShading: true,
          side: DoubleSide,
        })
      ),
      rise
    )
  );
  rock.streaks.position.y = rise(1) + 0.002;
  model.add(rock.streaks);
  const cottageSpots = level(
    scatterSpots(landmarkPoints(GROWS_NEAR.cottages), COTTAGES * 4, {
      heights: [0.04, 0.3],
      avoid: [...spots, ...tuftSpots, ...panSpots, ...fieldSpots],
      gap: 0.045,
    }),
    COTTAGES,
    0.02
  );
  const washes = [
    kit.wall,
    kit.washes[0],
    kit.wall,
    kit.washes[1],
    kit.wall,
    kit.washes[2],
  ] as Material[];
  cottageSpots.forEach((spot, index) => {
    const wash = washes[index % washes.length] as Material;
    plant(`cottage-${index}`, cottage(wash, kit.roof, index), spot);
  });

  const sail = track(
    new MeshStandardMaterial({
      color: token(stage, "--model-wall"),
      emissive: token(stage, "--model-wall"),
      emissiveIntensity: 0.3,
      roughness: 0.9,
      side: DoubleSide,
    })
  );
  const vessel = track(buildBoat(kit.washes[2], kit.wood, sail));
  const boat = vessel.boat;
  boat.position.y = 0.002;
  model.add(boat);
  function sailTo(turns: number): void {
    const { x, z, heading } = boatAt(turns);
    boat.position.x = x;
    boat.position.z = z;
    boat.rotation.y = heading;
  }
  sailTo(BOAT_REST);

  const swimmer = track(
    buildCreature({
      body: token(stage, "--creature-body"),
      belly: token(stage, "--creature-belly"),
      spout: token(stage, "--creature-spout"),
    })
  );
  model.add(swimmer.creature);

  const beacon = new PointLight(lampColour, 0, 0.7, 2);
  beacon.position.y = S * 9;
  stand("harbour")?.add(beacon);
  const white = new Color(0xffffff);
  const dawn = token(stage, "--light-horizon");
  const moonlight = token(stage, "--light-night");
  /** The light the island had before it followed the clock, kept for the "2004" look. */
  const STUDIO = {
    elevation: 53 * DEGREE,
    azimuth: 237 * DEGREE,
    strength: 1,
    warmth: 0,
  };
  /*
  The light follows the sun over Pretoria: a low, warm sun at dawn and dusk,
  high and white at midday, and at night a dim blue moon, with the lighthouse
  lamp, the campfire and the windows lit.
  */
  function light(): void {
    const day = loud ? STUDIO : daylight(new Date());
    const night = 1 - day.strength;
    sun.visible = day.strength > 0;
    sun.intensity = 2.2 * day.strength;
    sun.color.copy(white).lerp(dawn, day.warmth * 0.85);
    sun.position
      .set(...sunDirection(Math.max(day.elevation, 5 * DEGREE), day.azimuth))
      .multiplyScalar(3);
    moon.intensity = 0.9 * night;
    sky.color.copy(white).lerp(moonlight, night);
    sky.intensity = 0.45 + 0.65 * day.strength;
    ambient.intensity = 0.2 + 0.15 * day.strength;
    lamp.emissiveIntensity = 0.15 + 1.6 * night;
    panes.emissiveIntensity = 0.7 * night;
    beacon.intensity = 0.05 * night;
  }

  const lens = buildFlare(sunColour, token(stage, "--shore-shallow"));
  const flare = lens.flare;
  flare.visible = false;
  scene.add(flare);
  const eye = new Vector3();

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.08, 0.05);
  controls.enableDamping = !reduceMotion;
  controls.enablePan = false;
  controls.minDistance = 1.2;
  controls.maxDistance = 3.4;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = 1.2;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.35;
  controls.addEventListener("start", () => {
    controls.autoRotate = false;
  });
  controls.addEventListener("change", () => wake());
  // On a phone the model would trap the finger that scrolls the page, so it turns by itself instead.
  if (matchMedia("(pointer: coarse)").matches) {
    controls.enabled = false;
    canvas.style.touchAction = "pan-y";
  }

  /*
  Each label is pinned to the stage's top left corner and moved with a
  transform, which the browser can do without laying the page out again. It
  stands on a stalk over its landmark, or hangs from one under it near the top
  of the canvas (--stalk, --shift, data-below), so no label covers another or
  leaves the canvas; one whose landmark a hill hides is marked data-behind
  but still takes focus.
  */
  /** What hides a label is the terrace under the sight line, looked up from a cache because it is asked 160 times for each of nine labels a frame. */
  const terraceNear = terraceLookup();
  const labels = [...stage.querySelectorAll<HTMLElement>(".island-labels li")];
  const original = labels.map((li) => [
    li.style.getPropertyValue("--left"),
    li.style.getPropertyValue("--top"),
  ]);
  const placed = new Map<HTMLElement, string>();
  for (const li of labels) {
    li.style.setProperty("--left", "0px");
    li.style.setProperty("--top", "0px");
  }
  const projected = new Vector3();
  const lipRadius = craterLip();
  /** The rectangle on the canvas the crater and its lip cover, with room round it, that no plate may cover. */
  const craterOnScreen = (eased: number): Box => {
    const box = {
      left: Infinity,
      right: -Infinity,
      top: Infinity,
      bottom: -Infinity,
    };
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      projected
        .set(
          SUMMIT[0] + (lipRadius + 0.02) * Math.cos(angle),
          topAt(LEVELS.length, eased),
          SUMMIT[1] + (lipRadius + 0.02) * Math.sin(angle)
        )
        .project(camera);
      const x = ((projected.x + 1) / 2) * width;
      const y = ((1 - projected.y) / 2) * height;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y);
    }
    return box;
  };
  const plates = labels.map((li) => li.querySelector<HTMLElement>(".plate"));
  let sizes = plates.map(() => ({ width: 0, height: 0 }));
  const shaped = new Map<HTMLElement, string>();
  const marker = stand("house")?.getObjectByName(MARKER_NAME);

  let width = stage.clientWidth;
  let height = stage.clientHeight;
  interface Composer {
    render(): void;
    setSize(width: number, height: number): void;
    dispose(): void;
  }
  /** Set while the 2004 look is on: the bloom renders the frame instead of the renderer. */
  let composer: Composer | undefined;
  let eraComposer: Composer | undefined;
  let loud = false;
  function resize(): void {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    lens.scale((width / 800) * (loud ? 1.7 : 1));
    composer?.setSize(width, height);
    sizes = plates.map((plate) => ({
      width: plate?.offsetWidth ?? 0,
      height: plate?.offsetHeight ?? 0,
    }));
  }
  const observer = new ResizeObserver(([entry]) => {
    if (!entry) return;
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    resize();
    wake();
  });
  observer.observe(stage);
  resize();
  light();
  const clock = setInterval(() => {
    light();
    wake();
  }, DAYLIGHT_MS);

  const started = performance.now();
  let frame = 0;
  let drift = 0;
  let onScreen = true;
  let gone = false;
  /*
  A large animal surfaces in the open water now and then: first 20 to 60
  seconds after the island is raised, then after long gaps. The wait only runs
  while the model is on screen in a visible tab. With motion reduced it shows
  one still shape, once.
  */
  const random = Math.random;
  let wait = countdown(firstDelay(random) * 1000);
  let whaleTimer = 0;
  let stillTimer = 0;
  let plan: Surfacing | undefined;
  let swimStart = 0;
  let surfaced = false;
  function watching(): void {
    clearTimeout(whaleTimer);
    const now = performance.now();
    const waiting =
      !gone &&
      onScreen &&
      document.visibilityState === "visible" &&
      !plan &&
      !(reduceMotion && surfaced);
    if (!waiting) {
      wait.pause(now);
      return;
    }
    wait.run(now);
    whaleTimer = window.setTimeout(surface, wait.left(now));
  }
  function surface(): void {
    plan = planSurfacing(random);
    swimStart = performance.now();
    surfaced = true;
    wait = countdown(nextGap(random) * 1000);
    if (reduceMotion)
      stillTimer = window.setTimeout(wake, STILL_SECONDS * 1000);
    wake();
  }
  document.addEventListener("visibilitychange", watching);

  function wake(): void {
    if (frame === 0 && onScreen && !gone) frame = requestAnimationFrame(render);
  }
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    watching();
    wake();
  });
  visibility.observe(stage);

  function render(now: number): void {
    frame = 0;
    // On a phone, where it can't be dragged, the model keeps turning while it is on screen.
    if (
      controls.enabled &&
      controls.autoRotate &&
      now - started > AUTO_ROTATE_MS
    )
      controls.autoRotate = false;
    const t = reduceMotion ? 1 : Math.min(1, (now - started) / RAISE_MS);
    const eased = 1 - (1 - t) ** 3;
    layers.forEach((layer, index) => {
      layer.position.y = layerBase(index) * eased;
    });
    // The streaks scale from the top of the lowest terrace, so on the thinner upper terraces they float a little above their tread until the rise ends.
    rock.streaks.scale.y = Math.max(eased, 1e-3);
    // The floor rides the top of its own terrace and the lip the top of the highest one.
    const { floorTop, lipRise } = bowlAt(floorTerrace, eased);
    hollow.crater.position.y = floorTop;
    hollow.rim.position.y = lipRise;
    hollow.bowl.scale.y = Math.max(lipRise / bowlDepth, 1e-3);
    for (const [id, house] of buildings) {
      const anchor = anchors.get(id) as Vector3;
      house.position.y = anchor.y * eased - SINK;
    }
    if (marker && !reduceMotion) marker.rotation.y = now * 0.0012;
    if (!reduceMotion)
      sailTo(BOAT_REST + (now - started) / 1000 / BOAT_ROUTE.lapSeconds);
    if (!reduceMotion) water.lap((now - started) / 1000);
    if (loud && !reduceMotion) water.swell.offset.set(now * 2e-5, now * 1.3e-5);
    let swimming = false;
    if (plan) {
      const seconds = (performance.now() - swimStart) / 1000;
      swimming = seconds < (reduceMotion ? STILL_SECONDS : SURFACING.seconds);
      if (swimming)
        swimmer.pose(reduceMotion ? stillPose(plan) : whalePose(plan, seconds));
      else {
        swimmer.hide();
        plan = undefined;
        watching();
      }
    }
    const moved = controls.update();
    eye.copy(camera.position);
    const glint = glintPoint([eye.x, eye.y, eye.z], BACKLIGHT);
    flare.visible =
      loud &&
      glint !== null &&
      onBoard(glint, GLINT_INSET) &&
      heightAt(glint[0], glint[1]) < -0.02;
    if (glint) flare.position.set(glint[0], 0.005, glint[1]);
    if (composer) composer.render();
    else renderer.render(scene, camera);

    const ground = (x: number, z: number) => rise(terraceNear(x, z)) * eased;
    const screen = labels.map((li, index) => {
      const id = li.dataset.place ?? "";
      const base = anchors.get(id);
      const top = tops.get(id);
      if (!base || !top) return { x: -1e4, y: -1e4, behind: false, index };
      const y = base.y * eased + (top.y - base.y);
      const behind = occluded(
        [eye.x, eye.y, eye.z],
        [top.x, y, top.z],
        ground,
        160
      );
      projected.set(top.x, y, top.z).project(camera);
      return {
        x: ((projected.x + 1) / 2) * width,
        y: ((1 - projected.y) / 2) * height,
        behind,
        index,
      };
    });
    const stalk = width < PHONE_WIDTH ? PHONE_STALK : STALK;
    const crater = craterOnScreen(eased);
    const places = placeLabels(
      screen.map(({ x, y, index }) => ({
        x,
        y,
        ...(sizes[index] ?? { width: 0, height: 0 }),
      })),
      stalk,
      LABEL_GAP,
      { width, height, margin: LABEL_GAP },
      [crater]
    );
    labels.forEach((li, index) => {
      const at = screen[index];
      const place = places[index];
      if (!at || !place) return;
      li.toggleAttribute("data-behind", at.behind);
      const look = `${Math.round(stalk + place.lift)}px ${Math.round(place.shift)}px ${place.below}`;
      if (shaped.get(li) !== look) {
        shaped.set(li, look);
        li.style.setProperty("--stalk", `${Math.round(stalk + place.lift)}px`);
        li.style.setProperty("--shift", `${Math.round(place.shift)}px`);
        li.toggleAttribute("data-below", place.below);
      }
      const transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      if (placed.get(li) === transform) return;
      placed.set(li, transform);
      li.style.transform = transform;
    });
    // In the "2004" look the water keeps shimmering while the model is on screen, unless motion is reduced.
    if (
      t < 1 ||
      controls.autoRotate ||
      moved ||
      (loud && !reduceMotion) ||
      (swimming && !reduceMotion)
    )
      wake();
    // Otherwise only the boat and the sea's lap move, a pixel or so a second, so a few frames a second are plenty.
    else if (!reduceMotion && drift === 0)
      drift = window.setTimeout(() => {
        drift = 0;
        wake();
      }, DRIFT_MS);
  }
  /*
  The island is calm and matte by default. Typing "2004" turns on the look of a
  game from that year: a low sun glinting off shimmering water, a lens flare and
  bloom on everything bright. The bloom loads only then.
  */
  let era: Promise<void> | undefined;
  async function loadEra(): Promise<void> {
    const [
      { EffectComposer },
      { RenderPass },
      { UnrealBloomPass },
      { OutputPass },
    ] = await Promise.all([
      import("three/addons/postprocessing/EffectComposer.js"),
      import("three/addons/postprocessing/RenderPass.js"),
      import("three/addons/postprocessing/UnrealBloomPass.js"),
      import("three/addons/postprocessing/OutputPass.js"),
    ]);
    if (gone) return;
    const built = new EffectComposer(renderer);
    built.setPixelRatio(renderer.getPixelRatio());
    built.addPass(new RenderPass(scene, camera));
    built.addPass(
      new UnrealBloomPass(new Vector2(width, height), 0.8, 0.5, 0.78)
    );
    built.addPass(new OutputPass());
    built.setSize(width, height);
    composer = loud ? built : undefined;
    eraComposer = built;
  }
  function toggleEra(): void {
    loud = stage.dataset.era !== "2004";
    if (loud) stage.dataset.era = "2004";
    else delete stage.dataset.era;
    backlight.visible = loud;
    water.glint(loud);
    light();
    resize();
    era ??= loadEra();
    void era.then(() => {
      composer = loud ? eraComposer : undefined;
      wake();
    });
    wake();
  }
  stage.addEventListener("island-2004", toggleEra);

  stage.toggleAttribute("data-raised", true);
  watching();
  wake();

  return () => {
    gone = true;
    stage.removeEventListener("island-2004", toggleEra);
    void era?.then(() => eraComposer?.dispose());
    flare.dispose();
    delete stage.dataset.era;
    cancelAnimationFrame(frame);
    clearTimeout(drift);
    clearTimeout(whaleTimer);
    clearTimeout(stillTimer);
    document.removeEventListener("visibilitychange", watching);
    clearInterval(clock);
    observer.disconnect();
    visibility.disconnect();
    controls.dispose();
    scene.traverse((object) => {
      if (object instanceof LineLoop || object instanceof Mesh)
        object.geometry.dispose();
    });
    for (const thing of disposables) thing.dispose();
    renderer.dispose();
    canvas.remove();
    stage.toggleAttribute("data-raised", false);
    labels.forEach((li, index) => {
      li.style.removeProperty("transform");
      li.style.removeProperty("--stalk");
      li.style.removeProperty("--shift");
      li.removeAttribute("data-behind");
      li.removeAttribute("data-below");
      li.style.setProperty("--left", original[index]?.[0] ?? "");
      li.style.setProperty("--top", original[index]?.[1] ?? "");
    });
  };
}
