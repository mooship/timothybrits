import {
  BufferGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  type Material,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector3,
} from "three";
import { nestRings, traceContours } from "../lib/contours";
import { FLOWS } from "../lib/flows";
import type { Point } from "../lib/geometry";
import { bowlAt, layerBase, layerThickness, rise } from "../lib/layers";
import { craterLip, heightAt, LEVELS, SUMMIT, terraceAt } from "../lib/terrain";
import { buildCrater, buildFlows } from "./island-terrain";
import { cssColour, type Track } from "./three-helpers";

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

/** The raised terrain: one layer for each contour level, the crater cut into the top and the streaks of rock down one flank. */
export interface Relief {
  /** Each layer's material, so a plinth can match the step it stands on. */
  faces: readonly Material[];
  /** Moves every part to where it stands once the island has risen by `eased` (0 to 1). */
  rise(eased: number): void;
}

/** Builds the relief into `model`, in the colours of the page's tokens. */
export function buildRelief(
  stage: Element,
  model: Group,
  track: Track,
  matte: (name: string, roughness?: number, flatShading?: boolean) => Material
): Relief {
  const contourInk = track(
    new LineBasicMaterial({ color: cssColour(stage, "--contour-ink") })
  );
  const layers: Group[] = [];
  const faces: Material[] = [];
  LEVELS.forEach((level, index) => {
    const layer = new Group();
    const material = track(
      new MeshStandardMaterial({
        color: cssColour(stage, TERRAIN_LAYERS[index] as string),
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

  const floorTerrace = terraceAt(heightAt(...SUMMIT));
  const bowlDepth = rise(LEVELS.length) - rise(floorTerrace);
  const hollow = track(
    buildCrater(
      track(
        new MeshStandardMaterial({
          color: cssColour(stage, "--terrain-rim"),
          roughness: 0.95,
          flatShading: true,
          side: DoubleSide,
        })
      ),
      matte("--terrain-hollow", 1),
      { lip: craterLip(), drop: bowlDepth }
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
          color: cssColour(stage, "--terrain-flow"),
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

  return {
    faces,
    rise(eased) {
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
    },
  };
}
