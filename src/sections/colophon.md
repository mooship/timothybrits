## Built with

- [Astro](https://astro.build), with static output and no client-side framework.
- [Newsreader](https://fontsource.org/fonts/newsreader) for reading and headings, [JetBrains Mono](https://fontsource.org/fonts/jetbrains-mono) for code, coordinates and metadata.
- [Pagefind](https://pagefind.app) for full-text search. The index is built with the site, so search needs no server.
- [Satori](https://github.com/vercel/satori) and [Sharp](https://sharp.pixelplumbing.com) generate the Open Graph image for every post at build time.
- RSS, Atom and JSON Feed, all rendered from the same post data.
- Hosted on Cloudflare Workers.

## How it's written

Claude, Anthropic's AI model, writes most of the code on this site. I decide what the site should say and how it should look, and ask for changes; Claude makes them in [Claude Code](https://claude.ai/code), each on its own branch, and opens a pull request.

The repository's rules have Claude write the tests for the site's logic before the code itself, and every pull request has to pass the same checks before it can merge:

- Biome and ESLint for formatting and linting, including a check that new CSS works in every current browser.
- A full TypeScript type check, templates included.
- Unit tests, with 100% coverage required on the site's logic, and a test that holds the main colour pairings to WCAG contrast levels in both schemes.
- Browser tests in Playwright, with axe accessibility scans of every page in both colour schemes at phone and desktop widths.
- Lighthouse on the home page, the blog and the work page, which have to score 100 for performance, accessibility, best practices and SEO.

CodeQL and Semgrep also scan each pull request for security problems. Only I can override a failing check, nobody can push to the main branch directly, and merging a pull request is what deploys the site.

## Design

The design is called Datum, after the fixed point every measurement on a map is taken from. Each page is a survey sheet, with the coordinates of Pretoria along the top and ruled lines between sections. You don't need JavaScript to read any page.

The palette is warm paper and ink with one accent, jacaranda violet, after Pretoria in October, and it turns into a deep ink chart in dark mode. The island on the home page is a contour map in SVG, and a 3D island in three.js that loads only when you ask for it. Text passes WCAG AAA contrast in both colour schemes, and nothing moves under a reduced-motion preference.

## Performance and privacy

No tracking scripts beyond [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/), which is cookieless and doesn't fingerprint. Fonts and search assets are served from this site. Cloudflare, which hosts the site, keeps request logs that include details such as your IP address and the page you asked for, with the query string removed. The site also stores a few small things in your browser, such as the sound setting, and they never leave it.

## Source

The whole site is open source: [github.com/mooship/timothybrits](https://github.com/mooship/timothybrits), MIT licensed. If something looks broken, that repo is where to say so.
