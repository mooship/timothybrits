import { type PerspectiveCamera, Vector3 } from "three";
import type { Vec3 } from "../lib/geometry";
import {
  type Box,
  type LabelView,
  occluded,
  placeLabels,
  terraceLookup,
  viewChanged,
} from "../lib/island-life";
import { rise, topAt } from "../lib/layers";
import { craterLip, LEVELS, SUMMIT } from "../lib/terrain";
import type { Props } from "./island-props";

/** A raised plate's stalk in pixels, shorter on a phone, and the space kept between plates and inside the canvas's edges. */
const STALK = 12;
const PHONE_STALK = 8;
const PHONE_WIDTH = 480;
const LABEL_GAP = 4;

/** The labels over the raised island, each on a stalk over its landmark. */
export interface Labels {
  /** Reads the plates' sizes again. Call it when the canvas is resized. */
  measure(): void;
  /**
  Places every label for the current view, unless nothing in it has changed
  since the last time. Call it after the frame is drawn, so the camera's
  matrices are current.
  */
  place(view: {
    eased: number;
    target: Vector3;
    width: number;
    height: number;
  }): void;
  /** Gives the labels back to the flat map. */
  restore(): void;
}

/*
Each label is pinned to the stage's top left corner and moved with a
transform, which the browser can do without laying the page out again. It
stands on a stalk over its landmark, or hangs from one under it near the top
of the canvas (--stalk, --shift, data-below), so no label covers another or
leaves the canvas; one whose landmark a hill hides is marked data-behind
but still takes focus.
*/
export function bindLabels(
  stage: HTMLElement,
  camera: PerspectiveCamera,
  props: Pick<Props, "anchors" | "tops">
): Labels {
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
  const craterOnScreen = (
    eased: number,
    width: number,
    height: number
  ): Box => {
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
  let previous: LabelView | undefined;

  return {
    measure() {
      sizes = plates.map((plate) => ({
        width: plate?.offsetWidth ?? 0,
        height: plate?.offsetHeight ?? 0,
      }));
      previous = undefined;
    },
    place({ eased, target, width, height }) {
      const eye = camera.position;
      const view: LabelView = {
        eye: [eye.x, eye.y, eye.z],
        target: [target.x, target.y, target.z],
        eased,
        width,
        height,
      };
      if (!viewChanged(previous, view)) return;
      previous = view;
      const sight: Vec3 = view.eye;
      const ground = (x: number, z: number) => rise(terraceNear(x, z)) * eased;
      const screen = labels.map((li, index) => {
        const id = li.dataset.place ?? "";
        const base = props.anchors.get(id);
        const top = props.tops.get(id);
        if (!base || !top) return { x: -1e4, y: -1e4, behind: false, index };
        const y = base.y * eased + (top.y - base.y);
        const behind = occluded(sight, [top.x, y, top.z], ground, 160);
        projected.set(top.x, y, top.z).project(camera);
        return {
          x: ((projected.x + 1) / 2) * width,
          y: ((1 - projected.y) / 2) * height,
          behind,
          index,
        };
      });
      const stalk = width < PHONE_WIDTH ? PHONE_STALK : STALK;
      const places = placeLabels(
        screen.map(({ x, y, index }) => ({
          x,
          y,
          ...(sizes[index] ?? { width: 0, height: 0 }),
        })),
        stalk,
        LABEL_GAP,
        { width, height, margin: LABEL_GAP },
        [craterOnScreen(eased, width, height)]
      );
      labels.forEach((li, index) => {
        const at = screen[index];
        const place = places[index];
        if (!at || !place) return;
        li.toggleAttribute("data-behind", at.behind);
        const look = `${Math.round(stalk + place.lift)}px ${Math.round(place.shift)}px ${place.below}`;
        if (shaped.get(li) !== look) {
          shaped.set(li, look);
          li.style.setProperty(
            "--stalk",
            `${Math.round(stalk + place.lift)}px`
          );
          li.style.setProperty("--shift", `${Math.round(place.shift)}px`);
          li.toggleAttribute("data-below", place.below);
        }
        const transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
        if (placed.get(li) === transform) return;
        placed.set(li, transform);
        li.style.transform = transform;
      });
    },
    restore() {
      labels.forEach((li, index) => {
        li.style.removeProperty("transform");
        li.style.removeProperty("--stalk");
        li.style.removeProperty("--shift");
        li.removeAttribute("data-behind");
        li.removeAttribute("data-below");
        li.style.setProperty("--left", original[index]?.[0] ?? "");
        li.style.setProperty("--top", original[index]?.[1] ?? "");
      });
    },
  };
}
