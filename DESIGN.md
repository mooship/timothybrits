# DESIGN.md

Change this file when the design changes, then run the contrast tests (`pnpm test`). It describes the current look and nothing else. What must stay true through any look (contrast, 44px targets, the focus ring, reduced motion, the Content-Security-Policy, no sideways scroll, the placement and wording of Malak and Palestine, the easter-egg content rules, print) is in [AGENTS.md](AGENTS.md) and held by tests. Values live in `src/styles/tokens.css`, never here, and the steps for a change are in `.claude/skills/restyle/SKILL.md`.

## Name and mood

The design is called Datum: a survey sheet. By day it is warm paper with dark ink. By night it is a deep ink chart. There is one accent, a violet, used sparingly. It looks drawn: rules, labels and coordinates do the work that boxes, shadows and gradients do elsewhere. Both schemes follow the system setting.

## Type

- Serif (`--font-serif`): reading text and headings.
- Mono (`--font-mono`): coordinates, sheet labels, metadata and code.
- Two typefaces only. Labels and metadata are small mono with the letter spacing in `--letter-spacing-meta`.

## Colour roles

Each role has a day and a night value in `tokens.css`; use the role, never a value.

- Surface: `--paper` is the page, `--paper-deep` a second surface for wells and plates.
- Text: `--ink` for body and headings, `--ink-soft` for secondary text, `--muted` for metadata only (it meets AA, not AAA).
- Structure: `--rule` for the heavy rules, `--hairline` for dividers between rows.
- Accent: `--link`, `--signal` and `--pin` carry links, buttons, the focus ring and map pins; `--on-signal` is text on a `--signal` fill. `--accent-tint` and `--contour` are decoration only and never carry text.
- Code: `--code-bg` and `--code-ink` stay one light surface in both schemes.
- The flat island map: `--sea`, `--sea-line`, `--land-1` to `--land-11`, `--contour-ink`, with `--star-core` and `--star-rim` for the suns on the shelf and `--marker` for the house marker. Labels sit on paper plates, so no tint carries text.
- The raised island: `--shore-*` (water from shallows to deep), `--terrain-*` (ground from coast to summit), `--tree-*` and `--tuft-*`, `--model-*` (walls, washes, roof, stone, glass, lamp) and the light tokens. No text sits on these.
- The star map egg: the `--star-sky`, `--star-line`, `--star-label` and `--star-planet*` tokens, a night sky in both schemes.

## Rules and spacing

Rules are the structure: a 1.5px ink rule under the header, hairlines between rows, a double rule above the footer. Corners are nearly square (`--radius`). Space runs on a 4px unit (`--s1` to `--s16`). Reading text keeps to `--measure` and the page to `--content-width`. Controls are at least `--target` tall. There are no shadows, gradients or blur in the chrome, and the chrome moves only in short transitions.

## The island

The home page map is a dry volcanic island, drawn as a survey and also raised as a model. Stepped terraces climb a round cone, thinner and closer together near the top so the slope reads as one smooth rise, to a bowl of a crater with a pale lip and a near-black floor, drawn on the flat map as a ring with ticks pointing in, and a few thin streaks of darker rock run down the flank that faces the first view. Whitewashed houses with pastel washes sit on flat pads, olive trees and scrub are sparse, and a small fishing boat with a lateen sail goes round the coast. Now and then a whale surfaces in the deep water far out, blows a short spout and slips back under. It is calm, matte and low-poly, over a deep blue sea with pale shallows and a thin foam line, in clear dry light. The flat map keeps the survey tints. The place that inspired it is never named, in code, copy or comments.

## The feel in one paragraph

A quiet, exact sheet that someone drew by hand and labelled carefully: paper and ink, thin rules, small mono coordinates, one violet accent, and an island in the middle that is dry, bright and still. New things should look as if they were already on the sheet. Reach for a rule, a label or a coordinate before a box, and for a token before a new colour. Keep it sparse and legible, with the island's light clear and its surfaces matte.
