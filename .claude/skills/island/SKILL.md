---
name: island
description: "Work on the home page island and its raised 3D model: the modules, the rules any look must keep (frame rate, props, landmark pads, labels, the list, the 2004 look, the star map, the whale) and how to check labels and moving parts in headless Chromium. Use for any change to Island.astro, src/scripts/island-*.ts, terrain, scenery, labels, landmarks or the model's colours."
---

# Island

`Island.astro` is the home page map and its marker, with a 3D view loaded on demand. The 3D buttons on `/` and `/shelf` share `bindWebglToggle` in `src/scripts/webgl.ts`, which asks for a WebGL context only on a press. Each module has one job: `src/lib/terrain.ts` holds `heightAt` and the board; `contours.ts` the map's traced paths; `landmarks.ts` the landmarks, their pictograms (`LANDMARK_ICONS`), `plateName` and `pageLandmarks`; `coast.ts` the shore bands (`shoreDistances`); `sun.ts` the sun's position, which sets the light, and its glint; `scatter.ts` where trees and patches go; `scenery.ts` where each small prop (pier, mill, stall, hut, washing line, nets, summit flag) stands; `island-life.ts` where a model stands, label placement and hiding, and the boat's route; `src/scripts/island-terrain.ts` the trees, scrub, flowers, ground patches, boat and the "2004" lens flare; `src/lib/layers.ts` the model's layer heights as the layers rise; `src/lib/ease.ts` the shared smoothstep; `src/scripts/island-kit.ts` the landmark and cottage models and their materials, `island-relief.ts` the terrain layers, `island-scenery.ts` the small props and what drifts over the island (a balloon, birds, smoke; still under reduced motion), `island-props.ts` where the models, trees, scrub, flowers, pans and fields stand, `island-light.ts` the lights through the day, `island-labels.ts` label projection and placement, `island-era.ts` the "2004" bloom; `src/scripts/island-3d.ts` the scene and render loop that joins them. The 3D colours come from the `--shore-*`, `--terrain-*`, `--tree-*`, `--tuft-*`, `--model-*` and light tokens and the flat map from its own tokens; nothing on those colours carries text. Rules for any look:

## Rules for any look

- The model draws full-rate frames only while something moves, and otherwise about twenty a second while its boat sails, its sea laps and its scenery turns, drifts or ruffles (reduced motion stops all of that and shows the scenery still).
- Small props are placed by `sceneryPlan()` in `src/lib/scenery.ts`, off every landmark, pad and label stalk and clear of the boat's route and the whale's deep water; they are built from merged geometry (a few draw calls each), rise with the island, are decorative and never carry text, and anything that moves casts no shadow.
- Each landmark is a small model on a flat pad (`heightAt` levels the ground under it), so nothing sinks into a hill or hangs over a step.
- Each label is a link named by its visible words (the short label on a phone, `plateName` on a wide map) and at least 24px tall on a phone. Raised labels stay clear of each other and inside the canvas at every width, and are dimmed but still focusable when a hill hides their model.
- The list that links every place is a native `<details>` ("Browse as a list"), closed at every width, since opening it from a script would move the page. Under a 310px map the plates are hidden and the list is the way in.
- Typing "2004" restyles the island as a game from that year, with shimmering water, a lens flare and bloom. The bloom code loads only then, and the shimmer is off under reduced motion.
- The star map egg takes its planets from the landmarks, so a new landmark appears there too.
- A large animal surfaces in the deep open water (`src/lib/surfacing.ts`): first 20 to 60 seconds after the raise, then minutes apart, with the wait running only while the model is on screen in a visible tab. It is decorative, adds to the frames that draw at full rate for its few seconds, and shows one still shape under reduced motion.
- The island's sound (`island-sound.ts`, score in `src/lib/island-sound.ts`) is synthesised, quiet and silent unless the visitor turned sound on: a chime on the raise, a faint sea only while the model is on screen in a visible tab, a call and spout with the animal (not under reduced motion), and a soft pluck from one pentatonic scale when a label is clicked. It must start only from a visitor's press and stop when sound is turned off or the island is flattened.

## Checking a change

1. Load `visual-check` for the server, ports and clean-up. Launch Chromium with `args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]` so it has WebGL.
2. Open `/`, click `[data-island-raise]`, wait about eight seconds, then screenshot `[data-island-stage]`. Do it at 390x844 with touch and at 1440x900, in both schemes.
3. For labels, take a second shot twelve seconds later: the auto-rotation has moved the camera, and plates should have moved with their landmarks without hopping above and below or swapping places.
4. For a small prop, screenshot at a high `deviceScaleFactor` with a `clip` around it (scroll the stage into view first, then use viewport coordinates) and read the image.
5. Pure placement logic (`island-life.ts`, `scenery.ts`) gets a unit test first; a prop that moves gets a test that holds its geometry, such as a quarter turn looking like the start.
