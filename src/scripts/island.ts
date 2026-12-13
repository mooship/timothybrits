import { bindWebglToggle } from "./webgl";

const island = document.querySelector<HTMLElement>("[data-island]");
/** Below this map width the plates are hidden (see Island.astro), so the list is the way in. */
const NARROW_MAP = 310;

if (island) {
  const list = island.querySelector<HTMLDetailsElement>("[data-island-list]");
  const map = island.querySelector<HTMLElement>("[data-island-stage]");
  if (list && map && map.clientWidth < NARROW_MAP) list.open = true;

  const button = island.querySelector<HTMLButtonElement>("[data-island-raise]");
  const stage = island.querySelector<HTMLElement>("[data-island-stage]");
  const heading = island.querySelector<HTMLElement>("#h-island");
  if (button && stage && heading) {
    bindWebglToggle({
      button,
      idle: "Raise the island",
      starting: "Raising…",
      running: "Flatten it",
      async start() {
        const { raiseIsland } = await import("./island-3d");
        return raiseIsland(stage);
      },
      fallback: heading,
      failure:
        "This browser can't draw the island in 3D, so the flat map stays.",
    });
  }
}
