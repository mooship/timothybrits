import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EMBERS, emberAt } from "../lib/campfire";
import { flagLayers, hoisted } from "../lib/flag";
import { JETTY_LENGTH, type SceneryKind } from "../lib/scenery";
import type { Kit } from "./island-kit";
import type { Track } from "./three-helpers";

type Part = readonly [BufferGeometry, Material];

/** Moves a geometry to (x, y, z), after turning it about x, z and y in that order. */
function put(
  geometry: BufferGeometry,
  [x, y, z]: readonly [number, number, number],
  [rx, ry, rz]: readonly [number, number, number] = [0, 0, 0]
): BufferGeometry {
  return geometry.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const post = (r: number, h: number, sides = 6) =>
  new CylinderGeometry(r, r, h, sides);

/**
Joins the parts into one mesh for each material, so a prop of many small
pieces costs a few draw calls. The returned group owns the merged geometry.
*/
function compose(
  parts: readonly Part[],
  track: Track,
  { shadows = true }: { shadows?: boolean } = {}
): Group {
  const byMaterial = new Map<Material, BufferGeometry[]>();
  for (const [geometry, material] of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    byMaterial.set(material, [...(byMaterial.get(material) ?? []), flat]);
  }
  const group = new Group();
  for (const [material, geometries] of byMaterial) {
    const merged = mergeGeometries(geometries, false);
    for (const geometry of geometries) geometry.dispose();
    const mesh = new Mesh(track(merged), material);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    group.add(mesh);
  }
  return group;
}

/** A pier on stilts out over the water, with lanterns, crates and barrels at its head and a rowing boat tied alongside. Built along +x from the shore; `drop` is how far the water lies below the pier's deck. */
function jetty(kit: Kit, track: Track, drop: number): Group {
  const length = JETTY_LENGTH / PROP_SCALE;
  const along = (share: number) => length * share;
  const parts: Part[] = [
    [put(box(length, 0.003, 0.014), [length / 2, 0, 0]), kit.wood],
  ];
  for (const share of [0.1, 0.4, 0.7, 0.95]) {
    for (const z of [-0.0072, 0.0072]) {
      parts.push([
        put(post(0.0015, drop + 0.012), [along(share), -drop / 2 + 0.002, z]),
        kit.wood,
      ]);
    }
  }
  for (const share of [0.14, 0.9]) {
    parts.push([
      put(post(0.0008, 0.016), [along(share), 0.009, -0.0066]),
      kit.stone,
    ]);
    parts.push([
      put(new IcosahedronGeometry(0.0034, 0), [along(share), 0.019, -0.0066]),
      kit.lamp,
    ]);
  }
  parts.push([
    put(box(0.007, 0.006, 0.006), [along(0.45), 0.0045, 0.003]),
    kit.wood,
  ]);
  parts.push([
    put(box(0.006, 0.006, 0.006), [along(0.45), 0.0105, 0.0036], [0, 0.4, 0]),
    kit.wood,
  ]);
  for (const [share, z] of [
    [0.72, 0.0034],
    [0.82, -0.002],
  ] as const) {
    parts.push([
      put(post(0.0034, 0.008, 8), [along(share), 0.0055, z]),
      kit.band,
    ]);
  }
  const water = -drop + 0.0035;
  parts.push([
    put(box(0.026, 0.004, 0.009), [along(0.6), water, 0.0185], [0, 0.08, 0]),
    kit.washes[1],
  ]);
  parts.push([
    put(box(0.01, 0.0012, 0.0016), [along(0.6), water + 0.0028, 0.0185]),
    kit.wood,
  ]);
  return compose(parts, track);
}

/** A tower mill on a slope with four sails on a hub that `sails` turns. */
function windmill(kit: Kit, track: Track): { mill: Group; sails: Group } {
  const body = compose(
    [
      [
        put(new CylinderGeometry(0.008, 0.0125, 0.052, 8), [0, 0.026, 0]),
        kit.wall,
      ],
      [put(new ConeGeometry(0.0105, 0.016, 8), [0, 0.06, 0]), kit.roof],
      [put(box(0.005, 0.009, 0.0016), [0, 0.0045, 0.0125]), kit.wood],
      [
        put(box(0.004, 0.004, 0.0016), [0.0045, 0.03, 0.0098], [0, 0.45, 0]),
        kit.window,
      ],
      [
        put(post(0.0018, 0.006, 6), [0, 0.0475, 0.0095], [Math.PI / 2, 0, 0]),
        kit.wood,
      ],
    ],
    track
  );
  const arms: Part[] = [];
  /** A spot given in the sails' own frame, turned about the hub by `turn`. `put` turns a part about its own centre, so each part has to be moved round the hub to match. */
  const about = (x: number, y: number, z: number, turn: number) =>
    [
      x * Math.cos(turn) - y * Math.sin(turn),
      x * Math.sin(turn) + y * Math.cos(turn),
      z,
    ] as const;
  for (let i = 0; i < 4; i++) {
    const turn = (i * Math.PI) / 2;
    arms.push([
      put(box(0.0012, 0.04, 0.0012), about(0, 0.02, 0, turn), [0, 0, turn]),
      kit.wood,
    ]);
    arms.push([
      put(box(0.008, 0.026, 0.0006), about(0.0046, 0.025, 0.0006, turn), [
        0,
        0,
        turn,
      ]),
      kit.wall,
    ]);
  }
  const sails = compose(arms, track, { shadows: false });
  sails.position.set(0, 0.0475, 0.0125);
  const mill = new Group();
  mill.add(body, sails);
  return { mill, sails };
}

/** A market stall: a counter under a striped awning, with crates and a few fruits. */
function stall(kit: Kit, track: Track): Group {
  const parts: Part[] = [
    [put(box(0.03, 0.009, 0.012), [0, 0.0045, 0]), kit.wood],
  ];
  for (const x of [-0.0135, 0.0135]) {
    for (const z of [-0.0052, 0.0052]) {
      parts.push([put(post(0.0007, 0.026), [x, 0.013, z]), kit.wood]);
    }
  }
  for (let i = 0; i < 6; i++) {
    parts.push([
      put(
        box(0.005, 0.0012, 0.0175),
        [-0.0125 + i * 0.005, 0.0282, 0.0004],
        [0.2, 0, 0]
      ),
      i % 2 ? kit.wall : kit.band,
    ]);
  }
  for (const [x, material] of [
    [-0.008, kit.band],
    [-0.002, kit.lamp],
    [0.004, kit.leaf],
    [0.01, kit.band],
  ] as const) {
    parts.push([
      put(new IcosahedronGeometry(0.0026, 0), [x, 0.0112, 0]),
      material,
    ]);
  }
  parts.push([put(box(0.007, 0.006, 0.006), [0.02, 0.003, 0.004]), kit.wood]);
  parts.push([
    put(box(0.006, 0.005, 0.006), [0.0205, 0.0085, 0.0042], [0, 0.5, 0]),
    kit.wood,
  ]);
  return compose(parts, track);
}

/** A hut with a parasol and two loungers: a cabin in a wash under a gabled roof. */
function hut(kit: Kit, track: Track): Group {
  const roof = new ConeGeometry(0.0125, 0.008, 4)
    .rotateY(Math.PI / 4)
    .scale(1, 1, 0.8);
  const parts: Part[] = [
    [put(box(0.016, 0.012, 0.012), [0, 0.006, 0]), kit.washes[1]],
    [put(roof, [0, 0.016, 0]), kit.band],
    [put(box(0.004, 0.0075, 0.0012), [0, 0.00375, 0.0066]), kit.wood],
    [put(box(0.0036, 0.0036, 0.0012), [0.0054, 0.0075, 0.0066]), kit.window],
    [put(post(0.0006, 0.026), [0.026, 0.013, 0.014]), kit.wood],
    [
      put(new ConeGeometry(0.0125, 0.005, 8), [0.026, 0.0265, 0.014]),
      kit.washes[0],
    ],
  ];
  for (const z of [0.008, 0.016]) {
    parts.push([
      put(box(0.014, 0.0012, 0.0045), [0.006, 0.0036, z + 0.012], [0, 0, 0.18]),
      kit.wall,
    ]);
    parts.push([
      put(box(0.0012, 0.0036, 0.0045), [-0.0005, 0.0018, z + 0.012]),
      kit.wood,
    ]);
    parts.push([
      put(box(0.0012, 0.0036, 0.0045), [0.0125, 0.0018, z + 0.012]),
      kit.wood,
    ]);
  }
  return compose(parts, track);
}

/** Two posts with a line between them and four cloths hanging from it. */
function washingLine(kit: Kit, track: Track): Group {
  const parts: Part[] = [];
  for (const x of [-0.016, 0.016]) {
    parts.push([put(post(0.0007, 0.022), [x, 0.011, 0]), kit.wood]);
  }
  parts.push([put(box(0.032, 0.0004, 0.0004), [0, 0.0205, 0]), kit.stone]);
  const cloths = [kit.washes[0], kit.washes[1], kit.wall, kit.washes[2]];
  cloths.forEach((material, i) => {
    parts.push([
      put(box(0.0052, 0.0078 - (i % 2) * 0.0016, 0.0005), [
        -0.0112 + i * 0.0075,
        0.016,
        0,
      ]),
      material,
    ]);
  });
  return compose(parts, track);
}

/** Fishing nets drying: a frame of two uprights and a bar with a net draped over it and floats along its foot. */
function netFrame(kit: Kit, net: Material, track: Track): Group {
  const sheet = new PlaneGeometry(0.022, 0.016).rotateX(Math.PI / 2 - 0.6);
  const parts: Part[] = [];
  for (const x of [-0.012, 0.012]) {
    parts.push([put(post(0.0008, 0.02), [x, 0.01, 0]), kit.wood]);
  }
  parts.push([put(box(0.026, 0.0008, 0.0008), [0, 0.0196, 0]), kit.wood]);
  parts.push([put(sheet, [0, 0.0125, 0.0062]), net]);
  parts.push([put(sheet.clone(), [0, 0.0125, -0.0062], [0, Math.PI, 0]), net]);
  for (const x of [-0.008, -0.002, 0.004, 0.01]) {
    parts.push([
      put(new IcosahedronGeometry(0.0016, 0), [x, 0.0046, 0.0128]),
      kit.band,
    ]);
  }
  return compose(parts, track);
}

/** The flag of South Africa as thin layers, on both faces so it reads from either side, `height` tall with its hoist at the origin. */
function banner(kit: Kit, height: number): Part[] {
  const parts: Part[] = [];
  const step = height * 0.012;
  flagLayers().forEach(({ role, polygons }, layer) => {
    for (const polygon of polygons) {
      const [first, ...rest] = polygon;
      if (!first) continue;
      const shape = new Shape(
        [first, ...rest].map(([x, y]) => new Vector2(x, y))
      );
      for (const side of [1, -1]) {
        const face = new ShapeGeometry(shape).scale(height, height, 1);
        parts.push([
          face.translate(0, 0, side * step * (layer + 1)),
          kit.banner[role],
        ]);
      }
    }
  });
  return parts;
}

/** Where the middle of the summit flag sits at the foot of its pole, just above the cairn, and at the top. */
const FLAG_FOOT = 0.018;
const FLAG_TOP = 0.0535;

/** A pole on a small cairn, with a South African flag that `pennant` lets the loop raise and ruffle. */
function summitFlag(kit: Kit, track: Track): { flag: Group; pennant: Group } {
  const flag = compose(
    [
      [put(box(0.014, 0.004, 0.011), [0, 0.002, 0]), kit.stone],
      [put(box(0.009, 0.0035, 0.008), [0, 0.0058, 0], [0, 0.5, 0]), kit.stone],
      [put(post(0.0007, 0.06), [0, 0.033, 0]), kit.wood],
      [put(new IcosahedronGeometry(0.0016, 0), [0, 0.0635, 0]), kit.lamp],
    ],
    track
  );
  const height = 0.019;
  const pennant = compose(banner(kit, height), track, { shadows: false });
  pennant.position.set(0, FLAG_TOP, 0);
  flag.add(pennant);
  return { flag, pennant };
}

/** A hot-air balloon: a round envelope in three bands over a basket on four lines. */
function balloon(kit: Kit, track: Track): Group {
  const radius = 0.026;
  const band = (from: number, to: number) =>
    new SphereGeometry(radius, 12, 8, 0, Math.PI * 2, from, to - from).scale(
      1,
      1.18,
      1
    );
  const parts: Part[] = [
    [put(band(0, 1.05), [0, 0.06, 0]), kit.band],
    [put(band(1.05, 1.95), [0, 0.06, 0]), kit.wall],
    [put(band(1.95, Math.PI), [0, 0.06, 0]), kit.washes[0]],
    [put(box(0.0085, 0.0065, 0.0085), [0, 0.0085, 0]), kit.wood],
  ];
  for (const [x, z] of [
    [-0.003, -0.003],
    [0.003, -0.003],
    [-0.003, 0.003],
    [0.003, 0.003],
  ] as const) {
    parts.push([
      put(post(0.00035, 0.026), [x * 1.7, 0.026, z * 1.7]),
      kit.stone,
    ]);
  }
  return compose(parts, track, { shadows: false });
}

/** One bird gliding, as a flat V of two wings. */
function bird(kit: Kit, track: Track): Group {
  return compose(
    [
      [
        put(box(0.0085, 0.0007, 0.0034), [-0.0038, 0.0012, 0], [0, 0, 0.32]),
        kit.wall,
      ],
      [
        put(box(0.0085, 0.0007, 0.0034), [0.0038, 0.0012, 0], [0, 0, -0.32]),
        kit.wall,
      ],
      [put(box(0.0032, 0.0014, 0.0034), [0, 0, 0]), kit.wall],
    ],
    track,
    { shadows: false }
  );
}

/** Soft smoke from a fire: three puffs that rise, grow and fade in turn, and a few tiny embers that rise a short way and go out. */
function smoke(
  kit: Kit,
  track: Track
): {
  smoke: Group;
  puffs: { mesh: Mesh; material: MeshStandardMaterial }[];
  embers: { mesh: Mesh; material: MeshBasicMaterial }[];
} {
  const geometry = track(new IcosahedronGeometry(0.0055, 0));
  const group = new Group();
  const puffs = [0, 1, 2].map(() => {
    const material = track(
      new MeshStandardMaterial({
        color: (kit.wall as MeshStandardMaterial).color,
        roughness: 1,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    const mesh = new Mesh(geometry, material);
    group.add(mesh);
    return { mesh, material };
  });
  const sparkGeometry = track(new IcosahedronGeometry(0.0016, 0));
  const embers = Array.from({ length: EMBERS }, () => {
    const material = track(
      new MeshBasicMaterial({
        color: (kit.lamp as MeshStandardMaterial).color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const mesh = new Mesh(sparkGeometry, material);
    group.add(mesh);
    return { mesh, material };
  });
  return { smoke: group, puffs, embers };
}

/** A low post-and-rail fence round a rectangle `width` by `depth`, one mesh. */
export function buildFence(
  kit: Kit,
  track: Track,
  [width, depth]: readonly [number, number]
): Group {
  const parts: Part[] = [];
  const [hw, hd] = [width / 2, depth / 2];
  const sides = [
    [-hw, -hd, hw, -hd],
    [hw, -hd, hw, hd],
    [hw, hd, -hw, hd],
    [-hw, hd, -hw, -hd],
  ] as const;
  for (const [ax, az, bx, bz] of sides) {
    const length = Math.hypot(bx - ax, bz - az);
    const turn = -Math.atan2(bz - az, bx - ax);
    const posts = Math.round(length / 0.012);
    for (let i = 0; i < posts; i++) {
      const f = i / posts;
      parts.push([
        put(post(0.0007, 0.008, 4), [
          ax + (bx - ax) * f,
          0.004,
          az + (bz - az) * f,
        ]),
        kit.wood,
      ]);
    }
    for (const y of [0.0035, 0.0065]) {
      parts.push([
        put(
          box(length, 0.0006, 0.0006),
          [(ax + bx) / 2, y, (az + bz) / 2],
          [0, turn, 0]
        ),
        kit.wood,
      ]);
    }
  }
  return compose(parts, track);
}

/** What stands on the ground: each prop, the spot it stands on and how much room its feet need. */
export interface Stand {
  kind: SceneryKind;
  object: Group;
  /** The ground under its base is checked this far round it. */
  radius: number;
}

/** The scenery: what stands on the ground, what drifts in the air, and the call that moves it. */
export interface Scenery {
  /** Builds each prop at the origin, facing +x, to be put where `place` says. */
  stands: readonly Stand[];
  /** Soft smoke for the campfire: stand it where the fire is. */
  smoke: Group;
  /** Things that drift high over the island; added to the model as they are. */
  aloft: Group;
  /** Moves everything that moves, `seconds` into the show, with the island risen by `eased`. */
  animate(seconds: number, eased: number): void;
}

/** The props are built at this scale, so they read at the size the island shows. */
const PROP_SCALE = 1.5;

/** How high the balloon and the birds float above the model's floor. */
const BALLOON_HEIGHT = 0.38;
const BIRD_HEIGHT = 0.42;

/**
Builds every prop. `drop` is how far the sea lies below the top of the first
terrace, for the pier's stilts and the boat tied to it. The things that move
turn, ruffle or drift in `animate`; call it with a fixed time to leave them
still.
*/
export function buildScenery(kit: Kit, track: Track, drop: number): Scenery {
  const net = track(
    new MeshStandardMaterial({
      color: (kit.stone as MeshStandardMaterial).color,
      roughness: 1,
      side: DoubleSide,
      transparent: true,
      opacity: 0.8,
    })
  );
  const mill = windmill(kit, track);
  const flagged = summitFlag(kit, track);
  const fire = smoke(kit, track);
  const stands: Stand[] = [
    {
      kind: "jetty",
      object: jetty(kit, track, drop / PROP_SCALE),
      radius: 0.012,
    },
    { kind: "windmill", object: mill.mill, radius: 0.012 },
    { kind: "stall", object: stall(kit, track), radius: 0.016 },
    { kind: "terrace-hut", object: hut(kit, track), radius: 0.018 },
    { kind: "washing-line", object: washingLine(kit, track), radius: 0.018 },
    { kind: "net-frame", object: netFrame(kit, net, track), radius: 0.014 },
    { kind: "summit-flag", object: flagged.flag, radius: 0.014 },
  ];

  const aloft = new Group();
  const basket = balloon(kit, track);
  aloft.add(basket);
  const flock = new Group();
  const birds = [0, 1, 2, 3].map((i) => {
    const flyer = bird(kit, track);
    flyer.position.set(
      Math.cos(i * 1.9) * 0.05,
      Math.sin(i * 2.3) * 0.012,
      Math.sin(i * 1.9) * 0.05
    );
    flyer.rotation.y = i * 0.3;
    flock.add(flyer);
    return flyer;
  });
  aloft.add(flock);

  for (const { object } of stands) object.scale.setScalar(PROP_SCALE);
  return {
    stands,
    smoke: fire.smoke,
    aloft,
    animate(seconds, eased) {
      const grow = Math.max(eased, 1e-3);
      mill.sails.rotation.z = -seconds * 0.45;
      flagged.pennant.rotation.y = Math.sin(seconds * 1.7) * 0.28;
      flagged.pennant.position.y =
        FLAG_FOOT + (FLAG_TOP - FLAG_FOOT) * hoisted(seconds);
      fire.puffs.forEach(({ mesh, material }, i) => {
        const turn = (seconds / 7 + i / 3) % 1;
        mesh.position.set(
          Math.sin(turn * 5 + i) * 0.003,
          0.014 + turn * 0.05,
          0
        );
        mesh.scale.setScalar(0.5 + turn * 1.3);
        material.opacity = 0.5 * (1 - turn) * Math.min(1, turn * 6);
      });
      fire.embers.forEach(({ mesh, material }, i) => {
        const ember = emberAt(seconds, i);
        mesh.position.set(
          ember.drift * 0.004 * ember.rise,
          -0.004 + ember.rise * 0.03,
          Math.cos(i * 2.4) * 0.002
        );
        material.opacity = ember.opacity;
      });
      const drift = seconds / 190;
      basket.position.set(
        Math.cos(drift * Math.PI * 2) * 0.82,
        BALLOON_HEIGHT + Math.sin(seconds / 6) * 0.01,
        Math.sin(drift * Math.PI * 2) * 0.5
      );
      basket.scale.setScalar(grow);
      const glide = seconds / 70;
      flock.position.set(
        0.04 + Math.cos(glide * Math.PI * 2) * 0.45,
        BIRD_HEIGHT * grow,
        -0.06 + Math.sin(glide * Math.PI * 2) * 0.32
      );
      flock.rotation.y = -glide * Math.PI * 2 + Math.PI;
      flock.scale.setScalar(grow);
      birds.forEach((flyer, i) => {
        flyer.rotation.z = Math.sin(seconds * 0.8 + i) * 0.12;
      });
    },
  };
}
