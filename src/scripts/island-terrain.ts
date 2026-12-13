import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  LinearFilter,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  RingGeometry,
  Shape,
  ShapeGeometry,
} from "three";
import { Lensflare, LensflareElement } from "three/addons/objects/Lensflare.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LAP, SHORE_BANDS, SHORE_REACH, shoreDistances } from "../lib/coast";
import { type Flow, flowPoints, flowWidth } from "../lib/flows";
import type { Point, Vec3 } from "../lib/geometry";
import type { Pose } from "../lib/surfacing";
import { BOARD, heightAt, terraceAt } from "../lib/terrain";

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement("canvas");
  element.width = size;
  element.height = size;
  return [element, element.getContext("2d") as CanvasRenderingContext2D];
}

/**
A tiling normal map of small crossing swells. Every wave has whole-number
frequencies, so the edges meet when the texture repeats.
*/
function swellNormals(size = 128): CanvasTexture {
  const [element, context] = canvas(size);
  const image = context.createImageData(size, size);
  const waves = [
    [3, 1, 0],
    [1, 4, 1.3],
    [5, -2, 2.1],
    [-2, 3, 0.7],
    [7, 5, 4.2],
  ] as const;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let du = 0;
      let dv = 0;
      for (const [kx, ky, phase] of waves) {
        const slope =
          Math.cos(2 * Math.PI * ((kx * x + ky * y) / size) + phase) /
          Math.hypot(kx, ky);
        du += slope * kx;
        dv += slope * ky;
      }
      const nx = -du * 0.12;
      const ny = -dv * 0.12;
      const length = Math.hypot(nx, ny, 1);
      const at = (y * size + x) * 4;
      image.data[at] = ((nx / length) * 0.5 + 0.5) * 255;
      image.data[at + 1] = ((ny / length) * 0.5 + 0.5) * 255;
      image.data[at + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new CanvasTexture(element);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(7, 5);
  return texture;
}

export interface WaterColours {
  shallow: Color;
  deep: Color;
  surf: Color;
  sun: Color;
}

/** Texels across the water's chart texture, about two to the map pixel. */
const CHART_WIDTH = 640;

/**
The distance to the coast under every texel, packed into one byte each from
minus to plus `SHORE_REACH`. The shader turns it into crisp bands, so the edges
stay sharp however close the camera gets.
*/
function seaShore(width: number, depth: number): DataTexture {
  const columns = CHART_WIDTH;
  const rows = Math.round((CHART_WIDTH * depth) / width);
  const distances = shoreDistances(columns, rows, width, depth);
  const bytes = new Uint8Array(distances.length);
  distances.forEach((distance, texel) => {
    bytes[texel] = Math.round((distance / SHORE_REACH / 2 + 0.5) * 255);
  });
  const texture = new DataTexture(bytes, columns, rows, RedFormat);
  texture.unpackAlignment = 1;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const glsl = (value: number) => value.toFixed(5);

/**
Paints the chart's bands from the packed distance: a pale foam line at the
shore, then shallows, a middle depth and open water. Every edge rolls in and
out with the slow lap, softened by a pixel so it never flickers.
*/
const SEA_BANDS = `
float seaDistance = (texture2D(seaShore, vSeaUv).r * 2.0 - 1.0) * ${glsl(SHORE_REACH)};
float seaEdge = seaDistance + ${glsl(LAP.amplitude)} * sin(6.28318 * (seaTime / ${glsl(LAP.seconds)} - seaDistance / ${glsl(LAP.wavelength)}));
float seaSoft = fwidth(seaEdge) * 0.75;
vec3 seaColour = mix(seaSurf, seaShallow, smoothstep(${glsl(SHORE_BANDS[0])} - seaSoft, ${glsl(SHORE_BANDS[0])} + seaSoft, seaEdge));
seaColour = mix(seaColour, seaMiddle, smoothstep(${glsl(SHORE_BANDS[1])} - seaSoft, ${glsl(SHORE_BANDS[1])} + seaSoft, seaEdge));
seaColour = mix(seaColour, seaDeep, smoothstep(${glsl(SHORE_BANDS[2])} - seaSoft, ${glsl(SHORE_BANDS[2])} + seaSoft, seaEdge));
diffuseColor.rgb *= seaColour;
`;

/**
The sea as one plane, its bands drawn in the shader. It starts calm and matte;
`lap(seconds)` moves the bands' edges in and out, and `glint(true)` turns on
the swell normals and the sun's highlight for the "2004" egg, where moving the
swell's offset makes the water shimmer.
*/
export function buildWater(colours: WaterColours): {
  mesh: Mesh;
  swell: CanvasTexture;
  shore: DataTexture;
  lap(seconds: number): void;
  glint(on: boolean): void;
} {
  const { width, depth } = BOARD;
  const geometry = new PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
  const shore = seaShore(width, depth);
  const swell = swellNormals();
  const material = new MeshPhongMaterial({ normalMap: swell });
  const uniforms = {
    seaShore: { value: shore },
    seaTime: { value: 0 },
    seaSurf: { value: colours.surf },
    seaShallow: { value: colours.shallow },
    seaMiddle: { value: colours.shallow.clone().lerp(colours.deep, 0.5) },
    seaDeep: { value: colours.deep },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSeaUv;")
      .replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\nvSeaUv = vec2(uv.x, 1.0 - uv.y);"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vSeaUv;\nuniform sampler2D seaShore;\nuniform float seaTime;\nuniform vec3 seaSurf, seaShallow, seaMiddle, seaDeep;"
      )
      .replace("#include <map_fragment>", SEA_BANDS);
  };
  const matte = new Color(0, 0, 0);
  function glint(on: boolean): void {
    material.normalScale.setScalar(on ? 0.7 : 0);
    material.shininess = on ? 90 : 8;
    material.specular.copy(on ? colours.sun : matte);
  }
  function lap(seconds: number): void {
    uniforms.seaTime.value = seconds;
  }
  glint(false);
  const mesh = new Mesh(geometry, material);
  mesh.position.y = 0.0015;
  return { mesh, swell, shore, lap, glint };
}

const TREE_HEIGHT = 0.05;

/**
Low dry trees: a short, crooked trunk under a wide, flat crown. Each is turned
and sized a little differently.
*/
export function buildTrees(
  spots: readonly Point[],
  trunk: Material,
  foliage: Material
): { trees: Group[]; dispose(): void } {
  const trunkGeometry = new CylinderGeometry(0.0022, 0.0042, TREE_HEIGHT, 5)
    .translate(0, TREE_HEIGHT / 2, 0)
    .rotateZ(0.12);
  const crownGeometry = new IcosahedronGeometry(0.024, 0).scale(1, 0.45, 1);
  const crown = [
    [0.004, TREE_HEIGHT, 0, 1],
    [0.02, TREE_HEIGHT - 0.007, 0.008, 0.68],
    [-0.012, TREE_HEIGHT - 0.004, -0.01, 0.74],
  ] as const;
  const trees = spots.map((_, index) => {
    const tree = new Group();
    const stem = new Mesh(trunkGeometry, trunk);
    stem.castShadow = true;
    tree.add(stem);
    for (const [x, y, z, size] of crown) {
      const puff = new Mesh(crownGeometry, foliage);
      puff.position.set(x, y, z);
      puff.scale.setScalar(size);
      puff.castShadow = true;
      puff.receiveShadow = true;
      tree.add(puff);
    }
    tree.rotation.y = index * 1.9;
    tree.scale.setScalar(0.85 + ((index * 0.53) % 1) * 0.3);
    return tree;
  });
  return {
    trees,
    dispose() {
      trunkGeometry.dispose();
      crownGeometry.dispose();
    },
  };
}

/** Blades leaning out of one tuft of scrub: a lean, a turn and a length for each. */
const BLADES = [
  [0, 0, 1],
  [0.5, 1.3, 0.8],
  [0.45, 2.6, 0.9],
  [0.55, 3.9, 0.7],
  [0.4, 5.1, 0.85],
] as const;

/** Tufts of scrub: five spiky blades in one mesh each, turned and sized a little differently. */
export function buildTufts(
  spots: readonly Point[],
  foliage: Material
): { tufts: Mesh[]; dispose(): void } {
  const blades = BLADES.map(([lean, turn, length]) =>
    new ConeGeometry(0.0034, 0.024 * length, 4, 1)
      .translate(0, 0.012 * length, 0)
      .rotateZ(lean)
      .rotateY(turn)
  );
  const geometry = mergeGeometries(blades, false);
  for (const blade of blades) blade.dispose();
  const tufts = spots.map((_, index) => {
    const tuft = new Mesh(geometry, foliage);
    tuft.castShadow = true;
    tuft.rotation.y = index * 2.3;
    tuft.scale.setScalar(0.8 + ((index * 0.41) % 1) * 0.6);
    return tuft;
  });
  return { tufts, dispose: () => geometry.dispose() };
}

/**
Flat patches laid on the ground, such as pale flats and fields: thin rectangles
of `width` by `depth`, each turned a little differently.
*/
export function buildPatches(
  spots: readonly Point[],
  surface: Material,
  [width, depth]: readonly [number, number]
): { patches: Mesh[]; dispose(): void } {
  const geometry = new BoxGeometry(width, 0.002, depth);
  const patches = spots.map((_, index) => {
    const patch = new Mesh(geometry, surface);
    patch.receiveShadow = true;
    patch.rotation.y = index * 0.55;
    return patch;
  });
  return { patches, dispose: () => geometry.dispose() };
}

/**
The crater: a dark floor on the terrace the bowl bottoms out on, a pale wall
sloping up from it and a pale lip laid round the top, `drop` above the floor.
The group stands on the floor's terrace at the summit. `bowl` is the wall,
whose height follows the rise of the layers, and `rim` is the lip, which rides
the top of the wall.
*/
export function buildCrater(
  rim: Material,
  floor: Material,
  { lip, drop }: { lip: number; drop: number }
): { crater: Group; bowl: Group; rim: Mesh; dispose(): void } {
  const inset = 0.022;
  const rimGeometry = new RingGeometry(lip - 0.004, lip + 0.024, 40)
    .rotateX(-Math.PI / 2)
    .translate(0, 0.002, 0);
  const wallGeometry = new CylinderGeometry(
    lip - 0.004,
    lip - inset,
    drop,
    40,
    1,
    true
  ).translate(0, drop / 2, 0);
  const floorGeometry = new CircleGeometry(lip - inset, 40)
    .rotateX(-Math.PI / 2)
    .translate(0, 0.002, 0);
  const crater = new Group();
  const bowl = new Group();
  const lipMesh = new Mesh(rimGeometry, rim);
  lipMesh.receiveShadow = true;
  crater.add(bowl, lipMesh);
  for (const [geometry, material] of [
    [wallGeometry, rim],
    [floorGeometry, floor],
  ] as const) {
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    bowl.add(mesh);
  }
  return {
    crater,
    bowl,
    rim: lipMesh,
    dispose() {
      rimGeometry.dispose();
      wallGeometry.dispose();
      floorGeometry.dispose();
    },
  };
}

/**
Streaks of dark rock laid over the terraces down one flank. Each is a ribbon
that follows the stepped ground: flat on every tread, and up a short wall
where it crosses a terrace edge, which is found exactly so no dark stray hangs
over the drop. `rise(count)` is the height of the top of terrace `count`.
Heights are measured from the top of the lowest terrace, so the group stands
`rise(1)` up and its vertical scale follows the rise of the layers.
*/
export function buildFlows(
  flows: readonly Flow[],
  surface: Material,
  rise: (count: number) => number
): { streaks: Group; dispose(): void } {
  const stepAt = ([x, z]: Point) => terraceAt(heightAt(x, z));
  const geometries: BufferGeometry[] = [];
  const streaks = new Group();
  for (const flow of flows) {
    const path = flowPoints(flow);
    const edges = (at: Point, index: number): [Point, Point] => {
      const before = path[Math.max(0, index - 1)] as Point;
      const after = path[Math.min(path.length - 1, index + 1)] as Point;
      const length =
        Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
      const half = flowWidth(flow, index / (path.length - 1)) / 2;
      const nx = (-(after[1] - before[1]) / length) * half;
      const nz = ((after[0] - before[0]) / length) * half;
      return [
        [at[0] + nx, at[1] + nz],
        [at[0] - nx, at[1] - nz],
      ];
    };
    const positions: number[] = [];
    const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) =>
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    const tread = (
      [la, ra]: [Point, Point],
      [lb, rb]: [Point, Point],
      step: number
    ) => {
      const y = rise(step) - rise(1);
      quad(
        [la[0], y, la[1]],
        [ra[0], y, ra[1]],
        [rb[0], y, rb[1]],
        [lb[0], y, lb[1]]
      );
    };
    const lerp = (a: Point, b: Point, f: number): Point => [
      a[0] + (b[0] - a[0]) * f,
      a[1] + (b[1] - a[1]) * f,
    ];
    const mix = (
      [la, ra]: [Point, Point],
      [lb, rb]: [Point, Point],
      f: number
    ): [Point, Point] => [lerp(la, lb, f), lerp(ra, rb, f)];
    for (let i = 0; i < path.length - 1; i++) {
      const here = edges(path[i] as Point, i);
      const next = edges(path[i + 1] as Point, i + 1);
      const from = stepAt(path[i] as Point);
      const to = stepAt(path[i + 1] as Point);
      if (from === to) {
        tread(here, next, from);
        continue;
      }
      let [low, high] = [0, 1];
      for (let k = 0; k < 12; k++) {
        const middle = (low + high) / 2;
        const at = mix(here, next, middle);
        const centre: Point = [
          (at[0][0] + at[1][0]) / 2,
          (at[0][1] + at[1][1]) / 2,
        ];
        if (stepAt(centre) === from) low = middle;
        else high = middle;
      }
      const edge = mix(here, next, (low + high) / 2);
      tread(here, edge, from);
      tread(edge, next, to);
      const [top, bottom] = [Math.max(from, to), Math.min(from, to)];
      const [l, r] = edge;
      quad(
        [l[0], rise(top) - rise(1), l[1]],
        [r[0], rise(top) - rise(1), r[1]],
        [r[0], rise(bottom) - rise(1), r[1]],
        [l[0], rise(bottom) - rise(1), l[1]]
      );
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(positions), 3)
    );
    geometry.computeVertexNormals();
    geometries.push(geometry);
    const mesh = new Mesh(geometry, surface);
    mesh.receiveShadow = true;
    streaks.add(mesh);
  }
  return {
    streaks,
    dispose() {
      for (const geometry of geometries) geometry.dispose();
    },
  };
}

/**
A small fishing boat with its bow along +x: a painted hull, a short raked mast
and a triangular sail slung from a long yard that slopes up and aft from the
bow.
*/
export function buildBoat(
  hull: Material,
  spars: Material,
  sail: Material
): { boat: Group; dispose(): void } {
  const outline = new Shape();
  outline.moveTo(-0.03, -0.009);
  outline.lineTo(0.016, -0.009);
  outline.quadraticCurveTo(0.03, -0.006, 0.038, 0);
  outline.quadraticCurveTo(0.03, 0.006, 0.016, 0.009);
  outline.lineTo(-0.03, 0.009);
  outline.lineTo(-0.03, -0.009);
  const hullGeometry = new ExtrudeGeometry(outline, {
    depth: 0.008,
    bevelEnabled: false,
  }).rotateX(-Math.PI / 2);
  const mastGeometry = new CylinderGeometry(0.0013, 0.0016, 0.03, 4)
    .translate(0, 0.023, 0)
    .rotateZ(-0.12);
  const tack = [0.03, 0.01] as const;
  const peak = [-0.014, 0.066] as const;
  const clew = [-0.034, 0.012] as const;
  const yardLength = Math.hypot(peak[0] - tack[0], peak[1] - tack[1]);
  const yardGeometry = new CylinderGeometry(0.0009, 0.0009, yardLength, 4)
    .rotateZ(Math.atan2(peak[1] - tack[1], peak[0] - tack[0]) - Math.PI / 2)
    .translate((tack[0] + peak[0]) / 2, (tack[1] + peak[1]) / 2, 0);
  const canvas = new Shape();
  canvas.moveTo(tack[0], tack[1]);
  canvas.lineTo(peak[0], peak[1]);
  canvas.lineTo(clew[0], clew[1]);
  canvas.lineTo(tack[0], tack[1]);
  const sailGeometry = new ShapeGeometry(canvas);
  const boat = new Group();
  for (const [geometry, material] of [
    [hullGeometry, hull],
    [mastGeometry, spars],
    [yardGeometry, spars],
    [sailGeometry, sail],
  ] as const) {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    boat.add(mesh);
  }
  return {
    boat,
    dispose() {
      hullGeometry.dispose();
      mastGeometry.dispose();
      yardGeometry.dispose();
      sailGeometry.dispose();
    },
  };
}

/** The creature is built at this size and then scaled up, so it stands well above the boat. */
const SIZE = 1.2;

/**
A large animal as a few low flat-shaded pieces: a long dark body with a pale
underside, a tail that bends down to a flat fluke, two small fins and a spout
that grows and fades. `pose` sets it for a moment and `hide` puts it away.
*/
export function buildCreature(colours: {
  body: Color;
  belly: Color;
  spout: Color;
}): {
  creature: Group;
  pose(pose: Pose): void;
  hide(): void;
  dispose(): void;
} {
  const half = (length: number, height: number, width: number, at: number) => {
    const geometry = new IcosahedronGeometry(1, 1)
      .scale(length, height, width)
      .translate(at, 0, 0);
    const position = geometry.getAttribute("position");
    const paint: number[] = [];
    for (let face = 0; face < position.count; face += 3) {
      const middle =
        (position.getY(face) +
          position.getY(face + 1) +
          position.getY(face + 2)) /
        3;
      const colour = middle < -height / 4 ? colours.belly : colours.body;
      for (let corner = 0; corner < 3; corner++)
        paint.push(colour.r, colour.g, colour.b);
    }
    geometry.setAttribute(
      "color",
      new BufferAttribute(new Float32Array(paint), 3)
    );
    return geometry;
  };
  const foreGeometry = half(0.038, 0.0155, 0.0175, 0.022);
  const aftGeometry = half(0.038, 0.014, 0.0145, -0.024);
  const tailGeometry = new ConeGeometry(0.0085, 0.03, 5)
    .rotateZ(Math.PI / 2)
    .translate(-0.015, 0, 0);
  const lobes = new Shape();
  lobes.moveTo(0, 0);
  lobes.lineTo(-0.013, 0.028);
  lobes.lineTo(-0.009, 0);
  lobes.lineTo(-0.013, -0.028);
  lobes.lineTo(0, 0);
  const flukeGeometry = new ExtrudeGeometry(lobes, {
    depth: 0.003,
    bevelEnabled: false,
  })
    .rotateX(Math.PI / 2)
    .translate(-0.028, 0.0015, 0);
  const finGeometry = new IcosahedronGeometry(1, 0).scale(0.02, 0.0028, 0.0075);
  const dorsalGeometry = new ConeGeometry(0.0055, 0.014, 4).translate(
    0,
    0.007,
    0
  );
  const plumeGeometry = new CylinderGeometry(0.0075, 0.0016, 0.03, 5).translate(
    0,
    0.015,
    0
  );
  const skin = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    flatShading: true,
  });
  const dark = new MeshStandardMaterial({
    color: colours.body,
    roughness: 0.85,
    flatShading: true,
  });
  const pale = new MeshStandardMaterial({
    color: colours.belly,
    roughness: 0.85,
    flatShading: true,
  });
  const ripple = new MeshBasicMaterial({
    color: colours.spout,
    transparent: true,
    opacity: 0,
  });
  const spray = new MeshStandardMaterial({
    color: colours.spout,
    emissive: colours.spout,
    emissiveIntensity: 0.35,
    roughness: 0.9,
    flatShading: true,
    transparent: true,
    opacity: 0.85,
  });
  const creature = new Group();
  const tilt = new Group();
  const fore = new Group();
  const aft = new Group();
  const tail = new Group();
  tail.position.x = -0.042;
  tail.add(new Mesh(tailGeometry, dark), new Mesh(flukeGeometry, dark));
  fore.add(new Mesh(foreGeometry, skin));
  aft.add(new Mesh(aftGeometry, skin), tail);
  const dorsal = new Mesh(dorsalGeometry, dark);
  dorsal.position.set(-0.024, 0.0115, 0);
  dorsal.rotation.z = 0.3;
  aft.add(dorsal);
  for (const side of [-1, 1]) {
    const fin = new Mesh(finGeometry, pale);
    fin.position.set(0.018, -0.009, side * 0.019);
    fin.rotation.set(side * 0.5, side * -0.5, -0.4);
    fore.add(fin);
  }
  tilt.add(fore, aft);
  tilt.scale.setScalar(SIZE);
  const ringGeometry = new RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2);
  const ring = new Mesh(ringGeometry, ripple);
  ring.position.y = 0.0032;
  ring.scale.set(0.082, 1, 0.036);
  const plume = new Mesh(plumeGeometry, spray);
  plume.visible = false;
  creature.add(ring, tilt, plume);
  creature.visible = false;
  return {
    creature,
    pose(pose) {
      creature.visible = pose.shown;
      creature.position.x = pose.x;
      creature.position.z = pose.z;
      creature.rotation.y = pose.heading;
      tilt.position.y = pose.y;
      tilt.rotation.z = pose.pitch;
      fore.rotation.z = -pose.arch / 2;
      aft.rotation.z = pose.arch / 2;
      tail.rotation.z = pose.fluke;
      ripple.opacity = 0.4 * Math.min(1, Math.max(0, (pose.y + 0.035) / 0.035));
      plume.visible = pose.spout > 0;
      plume.position.set(0.036 * Math.cos(pose.pitch), pose.y + 0.0185, 0);
      plume.scale.set(
        0.5 + 0.5 * pose.spout,
        pose.spout,
        0.5 + 0.5 * pose.spout
      );
    },
    hide() {
      creature.visible = false;
    },
    dispose() {
      for (const geometry of [
        foreGeometry,
        aftGeometry,
        tailGeometry,
        flukeGeometry,
        finGeometry,
        dorsalGeometry,
        plumeGeometry,
        ringGeometry,
      ])
        geometry.dispose();
      skin.dispose();
      dark.dispose();
      spray.dispose();
      pale.dispose();
      ripple.dispose();
    },
  };
}

function glow(stops: readonly [number, string][]): CanvasTexture {
  const size = 64;
  const [element, context] = canvas(size);
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return new CanvasTexture(element);
}

/** Flare sizes in pixels on an 800px wide map; they scale with the map. */
const FLARE = [
  [150, 0],
  [26, 0.45],
  [48, 0.62],
  [22, 0.78],
  [80, 0.95],
] as const;

/**
A lens flare off the sun's glint on the water, drawn with gradients made here.
Set its size with `scale`, from the map's width and how loud the era is.
*/
export function buildFlare(
  sun: Color,
  tint: Color
): { flare: Lensflare; scale(factor: number): void } {
  const core = glow([
    [0, "rgba(255,255,255,1)"],
    [0.18, "rgba(255,255,255,0.55)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const ring = glow([
    [0, "rgba(255,255,255,0)"],
    [0.62, "rgba(255,255,255,0.05)"],
    [0.78, "rgba(255,255,255,0.35)"],
    [0.9, "rgba(255,255,255,0.05)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const disc = glow([
    [0, "rgba(255,255,255,0.35)"],
    [0.7, "rgba(255,255,255,0.2)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const flare = new Lensflare();
  const elements = FLARE.map(([size, distance], index) => {
    const texture = index === 0 ? core : index === 4 ? ring : disc;
    const element = new LensflareElement(
      texture,
      size,
      distance,
      index % 2 === 0 ? sun : tint
    );
    flare.addElement(element);
    return element;
  });
  return {
    flare,
    scale(factor) {
      elements.forEach((element, index) => {
        element.size = (FLARE[index]?.[0] ?? 0) * factor;
      });
    },
  };
}
