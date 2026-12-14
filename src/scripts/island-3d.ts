import {
  BoxGeometry,
  DoubleSide,
  Group,
  LineLoop,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { BEACON_REST, beaconAngle } from "../lib/beacon";
import type { Vec3 } from "../lib/geometry";
import { BOAT_ROUTE, boatAt } from "../lib/island-life";
import { glintPoint, sunFor } from "../lib/sun";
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
import { BOARD, heightAt, onBoard } from "../lib/terrain";
import { buildBeacon } from "./island-beacon";
import { type Composer, loadBloom } from "./island-era";
import { buildMaterials, MARKER_NAME, S } from "./island-kit";
import { bindLabels } from "./island-labels";
import { buildLighting } from "./island-light";
import { placeProps } from "./island-props";
import { buildRelief } from "./island-relief";
import type { IslandSound } from "./island-sound";
import {
  buildBoat,
  buildCreature,
  buildFlare,
  buildWater,
} from "./island-terrain";
import { cssColour } from "./three-helpers";

const RAISE_MS = 1100;
/** With a mouse, the model turns by itself this long after it rises, then rests until dragged. */
const AUTO_ROTATE_MS = 15000;
const CAMERA_START: Vec3 = [0.2, 1.55, 2.05];
/** The low sun sits where, from the starting view, it glints off the open water at the back left. */
const BACKLIGHT = sunFor(CAMERA_START, [-0.5, -0.35]);
/** The lens flare stays this far inside the board's edge. */
const GLINT_INSET = 0.02;
/** Where the boat sits when motion is reduced: off the front of the island, in view. */
const BOAT_REST = 0.3;
/** With only the boat, sea and scenery moving, frames come this far apart (20 a second): smooth enough for the sails, smoke and balloon. */
const DRIFT_MS = 50;
/** The boat's shadow is drawn again once the boat has moved this far (island units), about three texels of the shadow map. */
const SHADOW_STEP = 0.004;
/** The marker's shadow is drawn again each time it has turned this far (radians). */
const SHADOW_TURN = 0.3;
/** With motion reduced, the scenery stands still at this moment of its show: the sails, flags, flame, smoke, embers, balloon and dome wherever they are then. Keep it a multiple of two observatory cycles (src/lib/observatory.ts) so the dome stands where it began. */
const STILL_TIME = 120;
/** With motion reduced, the creature shows one still shape for this long. */
const STILL_SECONDS = 6;
/** How often the light catches up with the sun over Pretoria. */
const DAYLIGHT_MS = 5 * 60 * 1000;
/** The map's width over its height, which the camera frames the island for. */
const MAP_ASPECT = 800 / 560;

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
  renderer.shadowMap.type = PCFShadowMap;
  // The shadow map is drawn again only when a caster has moved: the rise, the boat, the marker, the light.
  renderer.shadowMap.autoUpdate = false;
  let shadowStale = true;
  let shadowEased = -1;
  let shadowTurn = 0;
  let shadowBoat: [number, number] = [Number.NaN, Number.NaN];

  const scene = new Scene();
  scene.background = cssColour(stage, "--paper");
  const camera = new PerspectiveCamera(30, 1, 0.4, 12);
  camera.position.set(...CAMERA_START);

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
        color: cssColour(stage, "--shore-deep"),
        roughness: 0.9,
      })
    )
  );
  board.position.y = -0.02;
  board.receiveShadow = true;
  model.add(board);

  const sunColour = cssColour(stage, "--light-day");
  const water = buildWater({
    shallow: cssColour(stage, "--shore-shallow"),
    deep: cssColour(stage, "--shore-deep"),
    surf: cssColour(stage, "--shore-foam"),
    sun: sunColour,
  });
  track(water.swell);
  track(water.shore);
  track(water.mesh.material as { dispose(): void });
  model.add(water.mesh);

  const { matte, kit, lamp, panes, lampColour } = buildMaterials(stage, track);
  const relief = buildRelief(stage, model, track);
  const props = placeProps(model, kit, relief.faces, track, matte);

  const sail = track(
    new MeshStandardMaterial({
      color: cssColour(stage, "--model-wall"),
      emissive: cssColour(stage, "--model-wall"),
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
      body: cssColour(stage, "--creature-body"),
      belly: cssColour(stage, "--creature-belly"),
      spout: cssColour(stage, "--creature-spout"),
    })
  );
  model.add(swimmer.creature);

  const lighting = buildLighting(
    stage,
    scene,
    { lamp, panes },
    BACKLIGHT,
    lampColour
  );
  lighting.beacon.position.y = S * 9;
  props.stand("harbour")?.add(lighting.beacon);
  const beam = buildBeacon(lampColour, track);
  props.stand("harbour")?.add(beam.group);
  function light(): void {
    lighting.update(loud);
    beam.shine(lighting.night);
    shadowStale = true;
  }

  const lens = buildFlare(sunColour, cssColour(stage, "--shore-shallow"));
  const flare = lens.flare;
  flare.visible = false;
  scene.add(flare);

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

  const labels = bindLabels(stage, camera, props);
  const marker = props.stand("house")?.getObjectByName(MARKER_NAME);

  let width = stage.clientWidth;
  let height = stage.clientHeight;
  /** Set while the 2004 look is on: the bloom renders the frame instead of the renderer. */
  let composer: Composer | undefined;
  let loud = false;
  function resize(): void {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // A taller canvas (a phone's) keeps the island's width and gains room above it for the plates.
    camera.zoom = Math.min(1, camera.aspect / MAP_ASPECT);
    camera.updateProjectionMatrix();
    lens.scale((width / 800) * (loud ? 1.7 : 1));
    composer?.setSize(width, height);
    labels.measure();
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
  let sound: IslandSound | undefined;
  /** Loaded on its own, so a page that never raises the island never downloads it. */
  void import("./island-sound")
    .then(({ createIslandSound }) => {
      if (gone) return;
      sound = createIslandSound();
      sound.raised();
      hear();
    })
    .catch(() => undefined);
  /** The sea is only heard while the model is on screen in a visible tab. */
  function hear(): void {
    sound?.audible(!gone && onScreen && document.visibilityState === "visible");
  }
  function watching(): void {
    hear();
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
    if (!reduceMotion) sound?.whale();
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

  const eye = new Vector3();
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
    relief.rise(eased);
    props.settle(eased);
    props.animate(reduceMotion ? STILL_TIME : (now - started) / 1000, eased);
    beam.aim(reduceMotion ? BEACON_REST : beaconAngle((now - started) / 1000));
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
    const boatMoved =
      Math.hypot(
        boat.position.x - shadowBoat[0],
        boat.position.z - shadowBoat[1]
      ) > SHADOW_STEP;
    // The house's marker spins, so its shadow is drawn again a few times a turn.
    const turn = Math.floor((now * 0.0012) / SHADOW_TURN);
    if (
      shadowStale ||
      eased !== shadowEased ||
      (marker && !reduceMotion && turn !== shadowTurn) ||
      boatMoved
    ) {
      shadowEased = eased;
      shadowTurn = turn;
      renderer.shadowMap.needsUpdate = true;
      shadowStale = false;
      shadowBoat = [boat.position.x, boat.position.z];
    }
    if (composer) composer.render();
    else renderer.render(scene, camera);
    labels.place({ eased, target: controls.target, width, height });
    // In the "2004" look the water keeps shimmering while the model is on screen, unless motion is reduced.
    if (
      t < 1 ||
      controls.autoRotate ||
      moved ||
      (loud && !reduceMotion) ||
      (swimming && !reduceMotion)
    )
      wake();
    // Otherwise only the boat, the sea's lap and the scenery drift, so twenty frames a second are plenty.
    else if (!reduceMotion && drift === 0)
      drift = window.setTimeout(() => {
        drift = 0;
        wake();
      }, DRIFT_MS);
  }
  /*
  The island is calm and matte by default. Typing "2004" turns on the look of a
  game from that year: a low sun glinting off shimmering water, a lens flare and
  bloom on everything bright. The bloom loads only then, and if it cannot load
  the island keeps drawing the normal way.
  */
  let era: Promise<Composer | undefined> | undefined;
  function toggleEra(): void {
    loud = stage.dataset.era !== "2004";
    if (loud) stage.dataset.era = "2004";
    else delete stage.dataset.era;
    lighting.backlight.visible = loud;
    water.glint(loud);
    light();
    resize();
    era ??= loadBloom(renderer, scene, camera, width, height)
      .then((built) => {
        if (!gone) return built;
        built.dispose();
        return undefined;
      })
      .catch(() => {
        era = undefined;
        return undefined;
      });
    void era.then((built) => {
      composer = loud ? built : undefined;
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
    sound?.dispose();
    stage.removeEventListener("island-2004", toggleEra);
    void era?.then((built) => built?.dispose());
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
    labels.restore();
  };
}
