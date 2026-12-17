# Timothy Brits

The source for [timothybrits.co.za](https://timothybrits.co.za), my personal site. It has short notes, a few longer posts, a shelf of things I like, my projects and CV, and a map of Pretoria's jacarandas. The home page is a hand-drawn island where every named place is a page of the site.

It works without JavaScript and has a light and a dark scheme that follow your system setting. It also has tags, full-text search, RSS, Atom and JSON feeds, and a share image for every post. It belongs to the Hotline Webring and the IndieWeb Webring.

## Stack

- [Astro](https://astro.build) with static output, and one on-demand `/health` route
- TypeScript and plain CSS
- [Cloudflare Workers](https://workers.cloudflare.com) through `@astrojs/cloudflare`
- [MapLibre GL JS](https://maplibre.org) and [Protomaps](https://protomaps.com) for the jacaranda map, with the tiles served from the site
- Pagefind for search, and `satori` with `sharp` for the share images
- Biome and ESLint for linting, Vitest for unit tests, and Playwright with axe for browser and accessibility checks

## Running it locally

You need the Node and pnpm versions listed under `engines` in `package.json`.

```sh
git clone https://github.com/mooship/timothybrits.git
cd timothybrits
pnpm install
pnpm run dev
```

The dev server runs at http://localhost:4321.

| Script                   | What it does                                             |
| ------------------------ | -------------------------------------------------------- |
| `pnpm run dev`           | Local dev server                                         |
| `pnpm run build`         | Type check, then a production build                      |
| `pnpm run preview`       | Build, then serve it the way Cloudflare will             |
| `pnpm run lint`          | Format and lint, fixing what it can                      |
| `pnpm test`              | Unit tests                                               |
| `pnpm run test:coverage` | Unit tests with the 100% coverage check on `src/lib`     |
| `pnpm run test:e2e`      | Browser and accessibility checks against the built site |
| `pnpm run lighthouse`    | Lighthouse against the built site                        |

`package.json` has the rest.

## Writing

- Notes go in `src/content/notes/`, one Markdown file each with a `pubDate`.
- Posts go in `src/content/blog/`, with a `title`, `description` and `pubDate`. Setting `draft: true` hides a post everywhere.
- Most pages, such as Now, Work and Uses, are Markdown files in `src/sections/`.

## Deploying

A push to `main` builds and deploys the site through Cloudflare Workers Builds, and every other branch gets a preview link. Changes go in through pull requests, and CI runs the lint, a build, the unit and browser tests, and Lighthouse first.

## More detail

- [DESIGN.md](DESIGN.md) describes the look.
- [ARCHITECTURE.md](ARCHITECTURE.md) covers how the site is put together.
- [AGENTS.md](AGENTS.md) has the working rules for anyone changing the code, including AI agents.

## Credits

The typefaces are Newsreader and JetBrains Mono, from Fontsource. On the jacaranda map, the records come from [GBIF.org](https://www.gbif.org) and the streets from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors through Protomaps. The ridges are shaded from the Copernicus DEM. The `/maps` page credits them in full.

## Licence

The code is [MIT](LICENSE).
