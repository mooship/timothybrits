import {
  CanvasTexture,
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
  MeshPhongMaterial,
  PlaneGeometry,
  QuadraticBezierCurve3,
  RedFormat,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { Lensflare, LensflareElement } from "three/addons/objects/Lensflare.js";
import { LAP, SHORE_BANDS, SHORE_REACH, shoreDistances } from "../lib/coast";
import { ISLAND_DEPTH, type Point } from "../lib/island";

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
  const width = 2.08;
  const depth = 2 * ISLAND_DEPTH + 0.08;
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
  mesh.receiveShadow = true;
  return { mesh, swell, shore, lap, glint };
}

const TREE_HEIGHT = 0.068;

/** Low-poly trees: a leaning trunk and six drooping fronds, turned and sized a little differently each. */
export function buildTrees(
  spots: readonly Point[],
  trunk: Material,
  frond: Material
): { trees: Group[]; dispose(): void } {
  const trunkGeometry = new TubeGeometry(
    new QuadraticBezierCurve3(
      new Vector3(0, 0, 0),
      new Vector3(0, TREE_HEIGHT * 0.55, 0),
      new Vector3(0.016, TREE_HEIGHT, 0)
    ),
    5,
    0.0032,
    5,
    false
  );
  const frondGeometry = new ConeGeometry(0.007, 0.05, 4, 1)
    .translate(0, 0.025, 0)
    .scale(1, 1, 0.3)
    .rotateZ(-1.95);
  const trees = spots.map((_, index) => {
    const tree = new Group();
    const stem = new Mesh(trunkGeometry, trunk);
    stem.castShadow = true;
    tree.add(stem);
    for (let i = 0; i < 6; i++) {
      const leaf = new Mesh(frondGeometry, frond);
      leaf.position.set(0.016, TREE_HEIGHT, 0);
      leaf.rotation.y = (i * Math.PI) / 3 + index;
      leaf.castShadow = true;
      tree.add(leaf);
    }
    tree.rotation.y = index * 2.4;
    tree.scale.setScalar(0.85 + ((index * 0.37) % 1) * 0.3);
    return tree;
  });
  return {
    trees,
    dispose() {
      trunkGeometry.dispose();
      frondGeometry.dispose();
    },
  };
}

const ACCENT_TREE_HEIGHT = 0.05;

/**
Accent trees: a short trunk under a wide, flat crown in the accent tint, the
way they stand over Pretoria's streets in October. Each is turned and sized a
little differently.
*/
export function buildAccentTrees(
  spots: readonly Point[],
  trunk: Material,
  foliage: Material
): { trees: Group[]; dispose(): void } {
  const trunkGeometry = new CylinderGeometry(
    0.0026,
    0.0042,
    ACCENT_TREE_HEIGHT,
    5
  ).translate(0, ACCENT_TREE_HEIGHT / 2, 0);
  const crownGeometry = new IcosahedronGeometry(0.026, 0).scale(1, 0.5, 1);
  const crown = [
    [0, ACCENT_TREE_HEIGHT, 0, 1],
    [0.016, ACCENT_TREE_HEIGHT - 0.006, 0.008, 0.7],
    [-0.014, ACCENT_TREE_HEIGHT - 0.004, -0.01, 0.75],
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
    tree.scale.setScalar(0.9 + ((index * 0.53) % 1) * 0.25);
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

/** A small sailing boat with its bow along +x: a wooden hull, a mast and one white sail. */
export function buildBoat(
  hull: Material,
  sail: Material
): { boat: Group; dispose(): void } {
  const outline = new Shape();
  outline.moveTo(-0.03, -0.009);
  outline.lineTo(0.016, -0.009);
  outline.quadraticCurveTo(0.03, -0.006, 0.036, 0);
  outline.quadraticCurveTo(0.03, 0.006, 0.016, 0.009);
  outline.lineTo(-0.03, 0.009);
  outline.lineTo(-0.03, -0.009);
  const hullGeometry = new ExtrudeGeometry(outline, {
    depth: 0.008,
    bevelEnabled: false,
  }).rotateX(-Math.PI / 2);
  const mastGeometry = new CylinderGeometry(0.0012, 0.0012, 0.056, 4).translate(
    0,
    0.036,
    0
  );
  const canvas = new Shape();
  canvas.moveTo(0.002, 0.012);
  canvas.lineTo(0.002, 0.06);
  canvas.lineTo(-0.026, 0.012);
  canvas.lineTo(0.002, 0.012);
  const sailGeometry = new ShapeGeometry(canvas);
  const boat = new Group();
  for (const [geometry, material] of [
    [hullGeometry, hull],
    [mastGeometry, hull],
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
      sailGeometry.dispose();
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
