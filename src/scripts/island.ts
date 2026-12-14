import { labelNotes } from "../lib/sound";
import { audioContext, playNotes } from "./sound";
import { bindWebglToggle } from "./webgl";

const island = document.querySelector<HTMLElement>("[data-island]");
if (island) {
  /* One listener for every plate. It plays inside the click, so the browser counts it as a gesture, and never stops the link. */
  island.addEventListener("click", (event) => {
    const link = (event.target as Element).closest(".island-labels a");
    const item = link?.closest("li");
    if (!item?.parentElement) return;
    playNotes(labelNotes([...item.parentElement.children].indexOf(item)));
  });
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
        /* Made inside the press, while the browser still counts it as one: Safari will not start audio from the code that runs after the imports. */
        audioContext();
        const { raiseIsland } = await import("./island-3d");
        return raiseIsland(stage);
      },
      fallback: heading,
      failure:
        "This browser can't draw the island in 3D, so the flat map stays.",
    });
  }
}
