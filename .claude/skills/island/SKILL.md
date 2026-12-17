---
name: island
description: "Work on the home page island map: the modules, the rules any look must keep (landmark pads, labels, the list, occasions) and how to check the labels at phone and desktop widths. Use for any change to Island.astro, terrain, contours, landmarks, the occasion drawings or the map's colours."
---

# Island

`Island.astro` is the home page map and its marker, an SVG drawn at build time with no script of its own. Each module has one job: `src/lib/terrain.ts` holds `heightAt`, the contour levels and the summit; `contours.ts` traces the height field into the map's bands, contour lines and depth lines; `landmarks.ts` holds the landmarks (`LANDMARKS`, all ten), the places with a plate (`PLACES`, one per page), their pictograms (`LANDMARK_ICONS`), `plateName` and `pageLandmarks`; `ease.ts` the shared smoothstep. The map takes its colours from `--sea`, `--sea-line`, `--land-*`, `--contour-line`, `--pin` and `--marker`, and the occasion drawings from `--tree-leaf`, `--model-lamp` and the `--banner-*` tokens; nothing on those colours carries text.

## Rules for any look

- Each landmark is a small pictogram on a flat pad (`heightAt` levels the ground under it), so no contour cuts through a drawing.
- Each label is a link named by its visible words (the short label on a phone, `plateName` on a wide map) and at least 24px tall on a phone. Labels stay clear of each other, of the other pictograms and inside the map at every width.
- The list that links every place is a native `<details>` ("Browse as a list"), closed at every width, since opening it from a script would move the page. Under a 310px map the plates are hidden and the list is the way in.
- Each place opens one page, never a section of one; every landmark has a plate. Ten is the limit at phone width, so a new page takes over a plate or goes in the footer.
- An occasion drawing stands clear of every place and label, reads at a glance on a phone without the field note, and its motion ends within five seconds (none under reduced motion).

## Checking a change

1. Load `visual-check` for the server, ports and clean-up.
2. Open `/` and screenshot `[data-island-stage]` at 320x700, 390x844 with touch and 1440x900, in both schemes. Add `?occasion=<name>` to see an occasion drawing.
3. For a small drawing, screenshot at a high `deviceScaleFactor` with a `clip` around it (scroll the stage into view first, then use viewport coordinates) and read the image.
4. Placement logic in `landmarks.ts` gets a unit test first; the label tests in `src/lib/landmarks.test.ts` hold the clearances.
