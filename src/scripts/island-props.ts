import {
  Box3,
  CylinderGeometry,
  type Group,
  type Material,
  Mesh,
  type Object3D,
  Vector3,
} from "three";
import type { Point } from "../lib/geometry";
import { footprint } from "../lib/island-life";
import { LANDMARKS, type LandmarkId, landmarkPoints } from "../lib/landmarks";
import { rise } from "../lib/layers";
import {
  FIELD_HEIGHTS,
  GROWS_NEAR,
  PAN_HEIGHTS,
  scatterSpots,
  TUFT_HEIGHTS,
} from "../lib/scatter";
import { sceneryPlan, sceneryPoints } from "../lib/scenery";
import {
  animateBuilding,
  building,
  cottage,
  FOOTPRINT,
  type Kit,
  S,
  SINK,
} from "./island-kit";
import { buildFence, buildScenery } from "./island-scenery";
import {
  buildBlooms,
  buildPatches,
  buildTrees,
  buildTufts,
} from "./island-terrain";
import type { Track } from "./three-helpers";

const TREES = 40;
const TUFTS = 50;
const BLOOMS = 20;
const PANS = 3;
const FIELDS = 9;
const COTTAGES = 11;
/** A field's patch and the fence round it, a little larger. */
const FIELD: readonly [number, number] = [0.07, 0.04];
const FIELD_FENCE: readonly [number, number] = [
  FIELD[0] + 0.012,
  FIELD[1] + 0.012,
];

/** Everything that stands on the terrain: the landmark models, trees, scrub, pans, fields and cottages. */
export interface Props {
  /** Where each prop's base sits, by id. */
  anchors: ReadonlyMap<string, Vector3>;
  /** The top of each landmark, where its label's stalk ends. */
  tops: ReadonlyMap<string, Vector3>;
  /** A landmark's model, once built. */
  stand(id: LandmarkId): Object3D | undefined;
  /** Moves every prop to where it stands once the island has risen by `eased` (0 to 1). */
  settle(eased: number): void;
  /** Moves what moves (the mill's sails, the flags, the observatory's dome, the smoke, the balloon and the birds) to `seconds` into the show. */
  animate(seconds: number, eased: number): void;
}

/** Builds the props into `model`, standing on the layers whose materials are `faces`. */
export function placeProps(
  model: Group,
  kit: Kit,
  faces: readonly Material[],
  track: Track,
  matte: (name: string, roughness?: number, flatShading?: boolean) => Material
): Props {
  /** Where each model's base sits, and the top of each landmark, where its label's stalk ends. */
  const anchors = new Map<string, Vector3>();
  const tops = new Map<string, Vector3>();
  const buildings = new Map<string, Object3D>();
  const houses: Group[] = [];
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
    houses.push(house);
    model.add(house);
    anchors.set(landmark.id, new Vector3(landmark.x, base, landmark.y));
    tops.set(
      landmark.id,
      new Vector3(landmark.x, base + size.max.y + 0.006, landmark.y)
    );
  }

  const plant = (id: string, tree: Object3D, [x, z]: Point, radius = 0.012) => {
    const { high } = footprint(x, z, radius);
    tree.position.set(x, rise(high), z);
    buildings.set(id, tree);
    anchors.set(id, new Vector3(x, rise(high), z));
    model.add(tree);
  };
  const stand = (id: LandmarkId) => buildings.get(id);
  const scenery = buildScenery(kit, track, rise(1) - 0.002);
  const plan = sceneryPlan();
  for (const { kind, object, radius } of scenery.stands) {
    const spot = plan[kind];
    if (!spot) continue;
    object.rotation.y = spot.heading;
    plant(`scenery-${kind}`, object, [spot.x, spot.y], radius);
  }
  const fire = buildings.get("camp");
  scenery.smoke.position.set(S * 1.4, S * 1.1, S * 2.2);
  fire?.add(scenery.smoke);
  model.add(scenery.aloft);
  const taken = sceneryPoints();
  const spots = scatterSpots(landmarkPoints(GROWS_NEAR.trees), TREES, {
    order: "scattered",
    avoid: taken,
  });
  const grove = track(
    buildTrees(spots, {
      trunk: matte("--tree-trunk", 0.9),
      frond: matte("--tree-frond", 0.85),
      leaf: matte("--tree-leaf", 0.85),
    })
  );
  spots.forEach((spot, index) => {
    const tree = grove.trees[index];
    if (tree) plant(`tree-${index}`, tree, spot);
  });
  const tuftSpots = scatterSpots(landmarkPoints(GROWS_NEAR.tufts), TUFTS, {
    heights: TUFT_HEIGHTS,
    avoid: [...spots, ...taken],
    gap: 0.03,
    order: "scattered",
  });
  const scrub = track(buildTufts(tuftSpots, matte("--tuft-leaf", 0.9)));
  tuftSpots.forEach((spot, index) => {
    const tuft = scrub.tufts[index];
    if (tuft) plant(`tuft-${index}`, tuft, spot);
  });
  const bloomSpots = scatterSpots(landmarkPoints(GROWS_NEAR.blooms), BLOOMS, {
    heights: TUFT_HEIGHTS,
    avoid: [...spots, ...tuftSpots, ...taken],
    gap: 0.04,
    order: "scattered",
  });
  const flowers = track(
    buildBlooms(bloomSpots, [
      matte("--tuft-bloom-1", 0.7),
      matte("--tuft-bloom-2", 0.7),
    ])
  );
  bloomSpots.forEach((spot, index) => {
    const bloom = flowers.blooms[index];
    if (bloom) plant(`bloom-${index}`, bloom, spot);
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
      avoid: taken,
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
      avoid: taken,
      gap: 0.075,
    }),
    FIELDS,
    0.03
  );
  const fields = track(
    buildPatches(fieldSpots, matte("--terrain-field", 0.95, false), FIELD)
  );
  fieldSpots.forEach((spot, index) => {
    const field = fields.patches[index];
    if (!field) return;
    if (index % 2 === 0) field.add(buildFence(kit, track, FIELD_FENCE));
    plant(`field-${index}`, field, spot);
  });
  const cottageSpots = level(
    scatterSpots(landmarkPoints(GROWS_NEAR.cottages), COTTAGES * 4, {
      heights: [0.04, 0.3],
      avoid: [...spots, ...tuftSpots, ...panSpots, ...fieldSpots, ...taken],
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
    plant(`cottage-${index}`, cottage(wash, kit, index), spot);
  });

  return {
    anchors,
    tops,
    stand,
    settle(eased) {
      for (const [id, house] of buildings) {
        const anchor = anchors.get(id) as Vector3;
        house.position.y = anchor.y * eased - SINK;
      }
    },
    animate(seconds, eased) {
      scenery.animate(seconds, eased);
      for (const house of houses) animateBuilding(house, seconds);
    },
  };
}
