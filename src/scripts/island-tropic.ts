import {
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  type Material,
  Mesh,
  MeshPhongMaterial,
  PlaneGeometry,
  QuadraticBezierCurve3,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from "three";
import { Lensflare, LensflareElement } from "three/addons/objects/Lensflare.js";
import { ISLAND_DEPTH, type Point } from "../lib/island";
import { chartBands } from "../lib/tropic";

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
The sea's colours drawn flat onto a canvas, like the depth tints on a chart:
a pale foam line hugging the shore, then shallows, a middle depth and open
water, each a crisp step at the flat map's depth lines.
*/
function seaChart(colours: WaterColours, width: number, depth: number) {
  const columns = CHART_WIDTH;
  const rows = Math.round((CHART_WIDTH * depth) / width);
  const element = document.createElement("canvas");
  element.width = columns;
  element.height = rows;
  const context = element.getContext("2d") as CanvasRenderingContext2D;
  const middle = colours.shallow.clone().lerp(colours.deep, 0.5);
  const bands = [colours.surf, colours.shallow, middle, colours.deep].map(
    (colour) => {
      const rgb = { r: 0, g: 0, b: 0 };
      colour.getRGB(rgb, SRGBColorSpace);
      return [rgb.r * 255, rgb.g * 255, rgb.b * 255];
    }
  );
  const image = context.createImageData(columns, rows);
  chartBands(columns, rows, width, depth).forEach((band, texel) => {
    image.data.set(bands[band] as number[], texel * 4);
    image.data[texel * 4 + 3] = 255;
  });
  context.putImageData(image, 0, 0);
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
The sea as one plane with the chart drawn on it. It starts calm and matte;
`glint(true)` turns on the swell normals and the sun's highlight for the
"2004" egg, and moving the swell's offset then makes the water shimmer.
*/
export function buildWater(colours: WaterColours): {
  mesh: Mesh;
  swell: CanvasTexture;
  chart: CanvasTexture;
  glint(on: boolean): void;
} {
  const width = 2.08;
  const depth = 2 * ISLAND_DEPTH + 0.08;
  const geometry = new PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
  const chart = seaChart(colours, width, depth);
  const swell = swellNormals();
  const material = new MeshPhongMaterial({ map: chart, normalMap: swell });
  const matte = new Color(0, 0, 0);
  function glint(on: boolean): void {
    material.normalScale.setScalar(on ? 0.7 : 0);
    material.shininess = on ? 90 : 8;
    material.specular.copy(on ? colours.sun : matte);
  }
  glint(false);
  const mesh = new Mesh(geometry, material);
  mesh.position.y = 0.0015;
  mesh.receiveShadow = true;
  return { mesh, swell, chart, glint };
}

const PALM_HEIGHT = 0.068;

/** Low-poly palms: a leaning trunk and six drooping fronds, turned and sized a little differently each. */
export function buildPalms(
  spots: readonly Point[],
  trunk: Material,
  frond: Material
): { palms: Group[]; dispose(): void } {
  const trunkGeometry = new TubeGeometry(
    new QuadraticBezierCurve3(
      new Vector3(0, 0, 0),
      new Vector3(0, PALM_HEIGHT * 0.55, 0),
      new Vector3(0.016, PALM_HEIGHT, 0)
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
  const palms = spots.map((_, index) => {
    const palm = new Group();
    const stem = new Mesh(trunkGeometry, trunk);
    stem.castShadow = true;
    palm.add(stem);
    for (let i = 0; i < 6; i++) {
      const leaf = new Mesh(frondGeometry, frond);
      leaf.position.set(0.016, PALM_HEIGHT, 0);
      leaf.rotation.y = (i * Math.PI) / 3 + index;
      leaf.castShadow = true;
      palm.add(leaf);
    }
    palm.rotation.y = index * 2.4;
    palm.scale.setScalar(0.85 + ((index * 0.37) % 1) * 0.3);
    return palm;
  });
  return {
    palms,
    dispose() {
      trunkGeometry.dispose();
      frondGeometry.dispose();
    },
  };
}

const BLOOM_HEIGHT = 0.05;

/**
Jacarandas: a short trunk under a wide, flat crown of purple, the way they
stand over Pretoria's streets in October. Each is turned and sized a little
differently.
*/
export function buildJacarandas(
  spots: readonly Point[],
  trunk: Material,
  bloom: Material
): { trees: Group[]; dispose(): void } {
  const trunkGeometry = new CylinderGeometry(
    0.0026,
    0.0042,
    BLOOM_HEIGHT,
    5
  ).translate(0, BLOOM_HEIGHT / 2, 0);
  const crownGeometry = new IcosahedronGeometry(0.026, 0).scale(1, 0.5, 1);
  const crown = [
    [0, BLOOM_HEIGHT, 0, 1],
    [0.016, BLOOM_HEIGHT - 0.006, 0.008, 0.7],
    [-0.014, BLOOM_HEIGHT - 0.004, -0.01, 0.75],
  ] as const;
  const trees = spots.map((_, index) => {
    const tree = new Group();
    const stem = new Mesh(trunkGeometry, trunk);
    stem.castShadow = true;
    tree.add(stem);
    for (const [x, y, z, size] of crown) {
      const puff = new Mesh(crownGeometry, bloom);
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
