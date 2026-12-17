# DESIGN.md

Change this file when the design changes, then run the contrast tests (`pnpm test`). It describes the current look and nothing else. What must stay true through any look (contrast, 44px targets, the focus ring, reduced motion, the Content-Security-Policy, no sideways scroll, the placement and wording of Malak and Palestine, the easter-egg content rules, print) is in [AGENTS.md](AGENTS.md) and held by tests. Values live in `src/styles/tokens.css`, never here, and the steps for a change are in `.claude/skills/restyle/SKILL.md`.

## Name and mood

The design is called Datum: a survey sheet. By day it is warm paper with dark ink. By night it is a deep ink chart. There is one accent, jacaranda, used sparingly: a deep blue-violet for links and buttons, and the paler bloom for drawn decoration such as the field book's contour, pictograms and petals. It looks drawn: rules, labels and coordinates do the work that boxes, shadows and gradients do elsewhere. Both schemes follow the system setting.

## Type

- Serif (`--font-body`): reading text and headings.
- Mono (`--font-meta`): coordinates, sheet labels and metadata. Code uses `--font-code`, which points at the same face.
- Two typefaces only. Labels and metadata are small mono with the letter spacing in `--letter-spacing-meta`.

## Colour roles

Each role has a day and a night value in `tokens.css`; use the role, never a value.

- Surface: `--surface` is the page, `--surface-raised` a second surface for wells and plates.
- Text: `--text` for body and headings, `--text-soft` for secondary text, `--text-muted` for metadata only (it meets AA, not AAA).
- Structure: `--border-strong` for the heavy rules, `--border` for dividers between rows.
- Accent: `--link`, `--accent` and `--pin` carry links, buttons, the focus ring and map pins; `--on-accent` is text on an `--accent` fill. `--accent-tint` (the bloom) and `--accent-line` are decoration only and never carry text.
- Code: `--code-bg` and `--code-text` stay one light surface in both schemes.
- The flat island map: `--sea`, `--sea-line`, `--land-1` to `--land-9`, `--contour-line`, with `--star-core` and `--star-rim` for the suns on the shelf and `--marker` for the house marker. Labels sit on surface plates, so no tint carries text.
- The occasion drawings on the island: `--tree-leaf`, `--model-lamp` and the `--banner-*` tokens for the flag. No text sits on these.

## Rules and spacing

Rules are the structure: a 1.5px ink rule under the header, hairlines between rows, a double rule above the footer. Corners are nearly square (`--radius`). Space runs on a 4px unit (`--s1` to `--s16`). Reading text keeps to `--measure` and the page to `--content-width`. Controls are at least `--target` tall. There are no shadows, gradients or blur in the chrome, and the chrome moves only in short transitions. Page changes crossfade in under 200ms as a view transition while the header and footer stay still, and not at all under reduced motion.

## The island

The home page map is a happy, lush island, drawn as a survey sheet. Terraced contour bands roll up from a soft, rounded hill, wide and gentle, climbing from pale warm flats at the shore through bright greens to a fresh green at the top, with no crater and no cone, in a pale sea with two depth lines. Each landmark is a small pictogram on a flat pad, and each carries a paper plate that opens a page. On an occasion one small drawing appears on the open slope, and is gone the next day. The map has no script and no animation of its own. The place that inspired it is never named, in code, copy or comments.

## The map

The jacaranda map on `/maps` is drawn from the same roles: `--surface` with `--surface-raised` for open land, `--relief` on the shaded side of the ridges, deeper the steeper the slope (lit from the north-west), `--sea` and `--sea-line` for water, `--border` and `--text-muted` for roads, a soft `--accent-tint` glow round each record and a `--pin` marker on it. It opens on the city centre and the eastern suburbs so it reads as Pretoria at a glance, with no title on the map itself: the Union Buildings, Church Square, Voortrekker Monument, Loftus Versfeld and the University of Pretoria as `--text` dots named in strong mono, the suburbs around them in spaced small mono, and the Apies River in serif italic. The N1 and N4 carry small boxed road numbers, and the corner carries a coordinate and a scale bar, like the rest of the sheet. On a phone the drawing names only the landmarks, in larger type, and drops the road numbers and the corner text. The drawing is the first paint and the fallback; the live map replaces it in place once it has drawn. The live map reads the same tokens and adds detail as you zoom in: the same landmarks and suburbs from the first view, above the records, the Apies named along its course, the ridges shaded in `--relief`, towns in strong mono `--text`, other suburbs in spaced capitals, main roads named from street level up and side streets once you are close, park and water names in `--text-muted`, railways dashed. Roads grade from `--border` side streets to `--text` highways, so the hierarchy reads without colour. Every label sits on a `--surface` halo, and every basemap label sits under the records.

## The feel in one paragraph

A quiet, exact sheet that someone drew by hand and labelled carefully: paper and ink, thin rules, small mono coordinates, one jacaranda accent, and an island in the middle that is green, bright and cheerful. New things should look as if they were already on the sheet. Reach for a rule, a label or a coordinate before a box, and for a token before a new colour. Keep it sparse and legible, with the island's colours warm and clear.
