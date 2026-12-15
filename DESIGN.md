# DESIGN.md

Change this file when the design changes, then run the contrast tests (`pnpm test`). It describes the current look and nothing else. What must stay true through any look (contrast, 44px targets, the focus ring, reduced motion, the Content-Security-Policy, no sideways scroll, the placement and wording of Malak and Palestine, the easter-egg content rules, print) is in [AGENTS.md](AGENTS.md) and held by tests. Values live in `src/styles/tokens.css`, never here, and the steps for a change are in `.claude/skills/restyle/SKILL.md`.

## Name and mood

The design is called Datum: a survey sheet. By day it is warm paper with dark ink. By night it is a deep ink chart. There is one accent, jacaranda, used sparingly: a deep blue-violet for links and buttons, and the paler bloom for drawn decoration such as the field book's contour, pictograms and petals. It looks drawn: rules, labels and coordinates do the work that boxes, shadows and gradients do elsewhere. Both schemes follow the system setting.

## Type

- Serif (`--font-serif`): reading text and headings.
- Mono (`--font-mono`): coordinates, sheet labels, metadata and code.
- Two typefaces only. Labels and metadata are small mono with the letter spacing in `--letter-spacing-meta`.

## Colour roles

Each role has a day and a night value in `tokens.css`; use the role, never a value.

- Surface: `--paper` is the page, `--paper-deep` a second surface for wells and plates.
- Text: `--ink` for body and headings, `--ink-soft` for secondary text, `--muted` for metadata only (it meets AA, not AAA).
- Structure: `--rule` for the heavy rules, `--hairline` for dividers between rows.
- Accent: `--link`, `--signal` and `--pin` carry links, buttons, the focus ring and map pins; `--on-signal` is text on a `--signal` fill. `--accent-tint` (the bloom) and `--contour` are decoration only and never carry text.
- Code: `--code-bg` and `--code-ink` stay one light surface in both schemes.
- The flat island map: `--sea`, `--sea-line`, `--land-1` to `--land-9`, `--contour-ink`, with `--star-core` and `--star-rim` for the suns on the shelf and `--marker` for the house marker. Labels sit on paper plates, so no tint carries text.
- The raised island: `--shore-*` (water from shallows to deep), `--terrain-*` (ground from coast to summit), `--tree-*`, `--tuft-*` (scrub and flowers), `--model-*` (walls, washes, roof, stone, glass, lamp) and the light tokens, whose sun and sky colours turn cool in the dark scheme. No text sits on these.
- The star map egg: the `--star-sky`, `--star-line`, `--star-label` and `--star-planet*` tokens, a night sky in both schemes.

## Rules and spacing

Rules are the structure: a 1.5px ink rule under the header, hairlines between rows, a double rule above the footer. Corners are nearly square (`--radius`). Space runs on a 4px unit (`--s1` to `--s16`). Reading text keeps to `--measure` and the page to `--content-width`. Controls are at least `--target` tall. There are no shadows, gradients or blur in the chrome, and the chrome moves only in short transitions. Page changes crossfade in under 200ms as a view transition while the header and footer stay still, and not at all under reduced motion.

## The island

The home page map is a happy, lush island, drawn as a survey and also raised as a model. Stepped terraces roll up from a soft, rounded hill, wide and gentle, climbing from pale warm flats at the shore through bright greens to a fresh green at the top, with no crater and no cone. Clear shallows fade to deeper blue behind a white surf line. Trees of two kinds (tall ones with drooping leaves and broad ones with round crowns), low scrub and small flowers grow reasonably thick across the slopes but never over a landmark. Whitewashed houses and bright washes sit on flat pads, and small things make the place feel lived in: a pier with a rowing boat and lanterns, a windmill, a market stall under a striped awning, a hut with a parasol, a washing line, nets drying, fenced fields, a South African flag on the summit, smoke from the campfire, a balloon and a few birds drifting over, and a small fishing boat with a triangular sail that goes round the coast. After dark the lighthouse sweeps a soft, faint beam round the harbour, and by day it is gone. Now and then a whale surfaces in the deep water far out, blows a short spout and slips back under. It is cheerful, matte and low-poly like a toy diorama, in warm sunny light in the light scheme and a calm, cool moonlit version in the dark scheme. The flat map keeps the survey tints. The place that inspired it is never named, in code, copy or comments.

## The feel in one paragraph

A quiet, exact sheet that someone drew by hand and labelled carefully: paper and ink, thin rules, small mono coordinates, one jacaranda accent, and an island in the middle that is green, bright and cheerful. New things should look as if they were already on the sheet. Reach for a rule, a label or a coordinate before a box, and for a token before a new colour. Keep it sparse and legible, with the island's light warm and clear and its surfaces matte.
