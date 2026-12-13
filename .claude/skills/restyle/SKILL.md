---
name: restyle
description: "Change the site's look: colours, type, rules, spacing or the island's character. Use when asked to restyle, retheme, redesign, change a colour or font, or make the site look different. It keeps DESIGN.md, tokens.css and the tests that name the look in step, and runs the checks that catch what a restyle misses."
---

# Restyle

`DESIGN.md` is the look and `src/styles/tokens.css` holds its values. `AGENTS.md` holds what must not change in any look; do not edit those invariants to make a new look pass. If a test fails because of the new look, fix the look.

## Steps

1. Edit `DESIGN.md` first, so the intent is written down: mood, type, colour roles, rules, the island's character. Never put a hex value in it, and never name the place that inspired the island.
2. Change token values in `tokens.css`, day and night. Keep each name; rename one only when its role changes, and name it by role, never by theme, place, plant or colour. Update the header comments in `tokens.css` that describe the look.
3. Run `pnpm test`. `src/lib/contrast.test.ts` holds the contrast ratios (AAA for ink, ink-soft and links, AA for muted, 7:1 for button text, 3:1 for the focus ring and rules) and `src/lib/tokens.test.ts` holds the naming deny-list. `code-theme.test.ts` holds the syntax colours against `--code-bg`, and `tokens.test.ts` checks that the `theme-color` metas in `Layout.astro`, the colours in `public/site.webmanifest` and the night colours in `src/pages/og/[slug].png.ts` still match the tokens, so change those by hand together.
4. Follow the colours outside the CSS, which the tests cannot see: the Open Graph card in `src/pages/og/[slug].png.ts` (satori cannot read CSS variables, so it repeats the night tokens by hand) and the typeface it loads, any font change in `astro.config.mjs`, the colours inside the `src/scripts/island-*.ts` files (the lights in `island-light.ts` and the shapes in `island-terrain.ts` and `island-scenery.ts` among them) that do not come from a token, and the `src/styles/star-map.css` palette.
5. Update what names the old look: e2e tests and docs (`README.md`, `AGENTS.md`, section markdown such as `colophon.md` and `src/sections/*.md`). Search for the old colour, font and theme words.
6. Run `pnpm run lint:check`, `pnpm run build` and `pnpm run test:e2e`.
7. Run the `visual-check` skill in both colour schemes at phone, tablet and desktop. Look at the home page and the island (flat and raised), a blog post, a standalone page, the generated Open Graph card for a post (`/og/<slug>.png` in the build output) and the print view (black on white, no `no-print` chrome). Fix what looks wrong.
8. Finish with the hand-off in `AGENTS.md`, naming any invariant the new look made hard to keep.
