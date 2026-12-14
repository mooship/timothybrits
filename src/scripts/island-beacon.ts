import {
  AdditiveBlending,
  BufferGeometry,
  type Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  RGBAFormat,
  Sprite,
  SpriteMaterial,
} from "three";
import { smooth } from "../lib/ease";
import { S } from "./island-kit";
import type { Track } from "./three-helpers";

const LENGTH = 0.34;
const START_WIDTH = 0.004;
const END_WIDTH = 0.045;
/** The lamp's height in the lighthouse model, where the beams start. */
const LAMP_HEIGHT = S * 9;
const BEAM_OPACITY = 0.6;
const HALO_OPACITY = 0.55;
const HALO_SIZE = S * 7;

/** A white texture whose alpha falls off by `alpha(u, v)`, both 0 to 1. */
function fade(
  width: number,
  height: number,
  alpha: (u: number, v: number) => number
): DataTexture {
  const data = new Uint8Array(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data[(y * width + x) * 4 + 3] = Math.round(
        255 * alpha(x / (width - 1), y / (height - 1))
      );
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Two opposite beams, each a flat ribbon and an upright one crossing along its length, widening as they go. */
function beamGeometry(): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const side of [1, -1]) {
    for (const upright of [false, true]) {
      const base = positions.length / 3;
      const quad = [
        [0, -START_WIDTH, 0, 0],
        [0, START_WIDTH, 0, 1],
        [side * LENGTH, END_WIDTH, 1, 1],
        [side * LENGTH, -END_WIDTH, 1, 0],
      ] as const;
      for (const [x, across, u, v] of quad) {
        positions.push(x, upright ? across : 0, upright ? 0 : across);
        uvs.push(u, v);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** The lighthouse's beam and halo: stand `group` in the lighthouse model. */
export interface Beacon {
  group: Group;
  /** Turns the beams to `angle` about the tower, from +x. */
  aim(angle: number): void;
  /** Sets how bright it all is for the night (0 by day, 1 in full dark); at 0 nothing draws. */
  shine(night: number): void;
}

/** Soft, additive light from the lamp: a pair of opposite beams that turn, and a halo around the lamp. Decorative, no shadows. */
export function buildBeacon(colour: Color, track: Track): Beacon {
  const beamMaterial = track(
    new MeshBasicMaterial({
      color: colour,
      map: track(
        fade(
          64,
          16,
          (u, v) =>
            Math.min(1, u * 10) *
            (1 - u) ** 1.1 *
            smooth(1 - Math.abs(2 * v - 1)) ** 2
        )
      ),
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
    })
  );
  const beams = new Mesh(track(beamGeometry()), beamMaterial);
  beams.castShadow = false;
  beams.receiveShadow = false;
  const turning = new Group();
  turning.add(beams);

  const haloMaterial = track(
    new SpriteMaterial({
      color: colour,
      map: track(
        fade(32, 32, (u, v) => {
          const radius = Math.hypot(2 * u - 1, 2 * v - 1);
          return (1 - Math.min(1, radius)) ** 2;
        })
      ),
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const halo = new Sprite(haloMaterial);
  halo.scale.setScalar(HALO_SIZE);

  const group = new Group();
  group.position.y = LAMP_HEIGHT;
  group.visible = false;
  group.add(turning, halo);
  return {
    group,
    aim(angle) {
      turning.rotation.y = angle;
    },
    shine(night) {
      group.visible = night > 0;
      beamMaterial.opacity = BEAM_OPACITY * night;
      haloMaterial.opacity = HALO_OPACITY * night;
    },
  };
}
