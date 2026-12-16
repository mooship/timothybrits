## Built with

- [Astro](https://astro.build), with static output and no client-side framework.
- [Newsreader](https://fontsource.org/fonts/newsreader) for reading and headings, [JetBrains Mono](https://fontsource.org/fonts/jetbrains-mono) for code, coordinates and metadata.
- [Pagefind](https://pagefind.app) for full-text search. The index is built with the site, so search needs no server.
- [Satori](https://github.com/vercel/satori) and [Sharp](https://sharp.pixelplumbing.com) generate the Open Graph image for every post at build time.
- [MapLibre GL JS](https://maplibre.org) and a [Protomaps](https://protomaps.com) basemap, from [OpenStreetMap](https://www.openstreetmap.org/copyright) data, with ridges shaded from the [Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM), for the [jacaranda map](/maps).
- RSS, Atom and JSON Feed, all rendered from the same posts and notes.
- An [llms.txt](/llms.txt) index for AI tools, linked from the head of every page, and a Markdown copy of every page.
- Hosted on Cloudflare Workers.

## How it's written

Claude, Anthropic's AI model, writes most of the code here. I decide what the site says and how it looks; Claude makes the changes and opens a pull request.

## Design

The design is called Datum, after the fixed point every measurement on a map is taken from. Each page is a survey sheet, with the coordinates of Pretoria along the top and ruled lines between sections. You don't need JavaScript to read any page.

The palette is warm paper and ink with one accent, jacaranda violet, after Pretoria in October, and it turns into a deep ink chart in dark mode. The island on the home page is a contour map drawn in SVG at build time, and each place on it is a page of the site. Text passes WCAG AAA contrast in both colour schemes, and nothing moves under a reduced-motion preference.

## Performance and privacy

No tracking scripts beyond [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/), which is cookieless and doesn't fingerprint. Fonts, search assets, map tiles and map labels are served from this site. Cloudflare, which hosts the site, keeps request logs that include details such as your IP address and the page you asked for, with the query string removed. The site also stores a few small things in your browser, such as which field note you saw last, and they never leave it.

## Source

The whole site is open source: [github.com/mooship/timothybrits](https://github.com/mooship/timothybrits), MIT licensed. If something looks broken, that repo is where to say so.
