import {
  AmbientLight,
  type Color,
  DirectionalLight,
  HemisphereLight,
  type MeshStandardMaterial,
  PointLight,
  type Scene,
} from "three";
import type { Vec3 } from "../lib/geometry";
import { daylight, sunDirection } from "../lib/sun";
import { cssColour } from "./three-helpers";

const DEGREE = Math.PI / 180;

/** The light the island had before it followed the clock, kept for the "2004" look. */
const STUDIO = {
  elevation: 53 * DEGREE,
  azimuth: 237 * DEGREE,
  strength: 1,
  warmth: 0,
};

/** The lights on the island and what they do through the day and night. */
export interface Lighting {
  /** The low, warm sun behind the island that the "2004" look turns on. */
  backlight: DirectionalLight;
  /** The lighthouse's glow: add it to the lighthouse model. */
  beacon: PointLight;
  /** How dark it is now, 0 by day to 1 in full dark, as of the last `update`. */
  night: number;
  /** Sets every light for the time now, or for the studio light while `studio` is true. */
  update(studio: boolean): void;
}

/**
The light follows the sun over Pretoria: a low, warm sun at dawn and dusk,
high and white at midday, and at night a dim blue moon, with the lighthouse
lamp, the campfire and the windows lit.
*/
export function buildLighting(
  stage: Element,
  scene: Scene,
  lit: { lamp: MeshStandardMaterial; panes: MeshStandardMaterial },
  backlightFrom: Vec3,
  lampColour: Color
): Lighting {
  const sky = new HemisphereLight(
    cssColour(stage, "--light-sky"),
    cssColour(stage, "--land-9"),
    1.1
  );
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
  const moon = new DirectionalLight(cssColour(stage, "--light-night"), 0);
  moon.position.set(...sunDirection(50 * DEGREE, 30 * DEGREE));
  scene.add(moon);
  // The "2004" egg's low, warm sun behind the island: no shadows, just the glint on the water and a rim on the hills.
  const backlight = new DirectionalLight(cssColour(stage, "--light-day"), 2.4);
  backlight.visible = false;
  backlight.position.set(
    backlightFrom[0] * 3,
    backlightFrom[1] * 3,
    backlightFrom[2] * 3
  );
  scene.add(backlight);
  const beacon = new PointLight(lampColour, 0, 0.7, 2);
  const noon = cssColour(stage, "--light-day");
  const skyDay = cssColour(stage, "--light-sky");
  const dawn = cssColour(stage, "--light-horizon");
  const moonlight = cssColour(stage, "--light-night");

  return {
    backlight,
    beacon,
    night: 0,
    update(studio) {
      const day = studio ? STUDIO : daylight(new Date());
      const night = 1 - day.strength;
      this.night = night;
      sun.visible = day.strength > 0;
      sun.intensity = 2.2 * day.strength;
      sun.color.copy(noon).lerp(dawn, day.warmth * 0.85);
      sun.position
        .set(...sunDirection(Math.max(day.elevation, 5 * DEGREE), day.azimuth))
        .multiplyScalar(3);
      moon.intensity = 0.9 * night;
      sky.color.copy(skyDay).lerp(moonlight, night);
      sky.intensity = 0.45 + 0.65 * day.strength;
      ambient.intensity = 0.26 + 0.2 * day.strength;
      lit.lamp.emissiveIntensity = 0.15 + 1.6 * night;
      lit.panes.emissiveIntensity = 0.7 * night;
      beacon.intensity = 0.05 * night;
    },
  };
}
