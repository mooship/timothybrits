# AGENTS.md

Instructions for anyone, human or AI, working on this repository. This is the one set of agent instructions: `CLAUDE.md` imports it and adds only what is specific to Claude Code, so every shared rule goes here. [README.md](README.md) is for people: what the site is, how to run it and the credits. The repo layout is in [ARCHITECTURE.md](ARCHITECTURE.md), and how to edit content is under Content authoring below. Project skills are in `.claude/skills/` and agents in `.claude/agents/`; they are plain Markdown any tool can read.

## Read before you change

- Any change to the shell, the design system, the island, the build, the Worker or the feeds: [ARCHITECTURE.md](ARCHITECTURE.md) (page assembly, blog, SEO endpoints, design system, styling, accessibility, easter eggs, island, OG images, Astro quirks).
- Anything that changes how the site looks: [DESIGN.md](DESIGN.md), and the `restyle` skill for a change of look; the `island` skill for the island.
- Deployment, headers and the CSP: "Deployment" below.

## About

Timothy Brits is a personal site and blog built with Astro, hosted on Cloudflare Workers via the `@astrojs/cloudflare` adapter. Nothing needs a script to read it. The current look is in [DESIGN.md](DESIGN.md); this file holds what stays true through any redesign, and `.claude/skills/restyle/SKILL.md` is the procedure for changing the look. Public branding uses the author's full name; the repository and Worker are named `timothybrits`. The home page renders at `/` and the blog lives at `/blog`. Every page is prerendered (`output: "static"`) except `/health` (liveness), which is on demand.

## Commands

```bash
pnpm run dev           # start dev server (cf workers types, then astro dev)
pnpm run build         # cf workers types, typecheck, astro build, then lint:geo
pnpm run typecheck     # astro sync, then tsc with the Astro content mapper (checks .astro files too)
pnpm run lint          # biome check --write, then ESLint --fix for CSS and Markdown
pnpm run lint:check    # the same checks without writing: what CI runs
pnpm run lint:geo      # geolint on the built jacaranda GeoJSON (after a build): fails on errors, not warnings
pnpm run format        # biome format --write (.astro files are not formatted, see Conventions)
pnpm run preview       # build, then `astro preview`: the built Worker and static assets in workerd, with local bindings
pnpm run deploy        # build, then `cf deploy`: never run without the user's explicit go-ahead, see Safety
pnpm run deploy:ci     # `cf deploy` without a build: what Workers Builds runs, see Deployment
pnpm test             # run Vitest unit tests
pnpm run test:coverage # run Vitest with coverage: CI fails under 100% lines/branches/functions/statements in src/lib
pnpm run test:e2e      # run Playwright against the built Worker (`pnpm run preview` on port 8788, or `E2E_PORT`); also runs in CI; set `E2E_CHROMIUM_PATH` where the pre-installed Chromium is not the build this Playwright downloads
pnpm run lighthouse    # run Lighthouse CI against the built site (median of 5 runs; blocking in CI, see CI)
```

`pnpm run build` regenerates Cloudflare binding types (`cf workers types --include-runtime=false` into `.cloudflare/types/index.d.ts`), type-checks, then builds. The Cloudflare Vite plugin rewrites that file on every sync and build, so `astro.config.mjs` also passes `types: { includeRuntime: false }`. The full runtime type set is switched off because it pulls in Cloudflare's `HTMLRewriter` `Element` type, which collides with DOM's `Element.append` and breaks type-checking on every client-side `<script>` block. `Env` is still generated from `cloudflare.config.ts`; nothing imports `cloudflare:workers` at the moment.

TypeScript is a prerelease, pinned to an exact version in `package.json` (a caret range resolves to nightly builds). `@astrojs/ts-content-mapper` is registered in `tsconfig.json` and `--runExternalCode` lets `tsc` run it, so frontmatter and template expressions in `.astro` files are type-checked without `astro check`. Do not use `astro check` or typescript-eslint: the content mapper and `tsc` do that job, and typescript-eslint cannot run on TypeScript 7. Move to the stable release when one ships.

## Engineering principles

- **Test first for logic (TDD).** New logic in `src/lib/` ships with its test in the same commit, written first: watch it fail for the right reason, make it pass, then tidy. Every logic module there (`blog.ts`, `feed.ts`, `xml.ts`, `health.ts` and the rest) has a matching `*.test.ts`; keep that 1:1 and keep coverage at 100% by writing the missing test, not by excluding code. Reproduce a bug in a test before fixing it, and never weaken or skip a test to get green. Components, pages and layouts have no unit test; the typecheck, build, Playwright and axe suites cover them.
- **One job per module, extend by adding files (SOLID, open/closed above all).** A post is a file in `src/content/blog/`, a section is a markdown file in `src/sections/`, and a standalone page is a thin wrapper around one; adding any of them edits nothing else. Each `src/lib/` module has one reason to change: `blog.ts` queries content, `tags.ts` groups by tag, `markdown.ts` renders it, `site.ts` and `dates.ts` hold the site facts and date formats, `feed.ts` builds feed items, `xml.ts` escapes, `health.ts` builds the liveness response. Modules depend on narrow shapes instead of platform objects, so tests pass a plain fake. Plain functions are enough; do not invent a class hierarchy or plugin system the site has no use for.
- **One source for each fact (DRY).** `markdown-config.ts`, `blog.ts` and `feed.ts` exist so `astro.config.mjs`, the blog pages and the three feeds agree; the `draft` filter lives only in `getBlogPosts()`; a component declares its props once as `Props` and the typecheck enforces every call site. Add shared logic there instead of copying it inline, and do not merge code that only looks alike.
- **Keep it simple and build only what is needed (KISS, YAGNI).** One author, one design, one deployment target: no options, props or abstraction layers for a second use case that does not exist yet.
- **Stay on task.** Mention a nearby problem instead of fixing it unless it blocks the work.

## Conventions

### Commit messages

Use [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) for every commit: `<type>[optional scope][!]: <description>`. Types are lowercase: `feat` for new features, `fix` for bug fixes, and `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `style` and `chore`. Mark breaking changes with `!` before the colon or a `BREAKING CHANGE: <description>` footer and explain the impact; a visual redesign alone is not a breaking API change.

- Use an optional short scope such as `design` or `deps` and a concise imperative description, for example `feat(design): add a dark scheme` or `chore(deps): update compatible dependencies`.
- **Tool attribution.** A commit an AI tool helped write carries its `Co-Authored-By` trailer, and the squash commit keeps it. Commit messages and pull request descriptions carry no session link and no "Generated with" footer: `.claude/settings.json` turns the pull request footer off, and the `commit-msg` hook in `lefthook.yml` rejects a session link or footer in a commit message.
- **Agent commits use the Claude identity.** An AI agent commits as `Claude <noreply@anthropic.com>` (`git config user.name Claude` and `git config user.email noreply@anthropic.com`) so GitHub verifies them, and does not author them as the owner. The message rules above still apply.
- Separate an optional body and footers from the subject with a blank line. Explain why a change was needed rather than listing every edited file, and keep commits focused. Do not rewrite published history just to adopt this convention.

### Code style

- **Name by role.** Style names say what a thing does, never how it looks: tokens, classes, constants and files are named by role (`--accent`, `--surface`, `--font-body`), never by colour, typeface, theme, place or plant (`--land-3`, not `--jungle`), so a restyle changes values and renames nothing. Names that describe what a drawing shows (`--sea`, the jacaranda records) are fine. Every colour lives in `src/styles/tokens.css`, print included; the only copies are where CSS cannot reach (the theme-colour metas, the web manifest, the share images and the syntax colours in `src/lib/code-theme.ts`). `src/lib/tokens.test.ts` fails on a theme word in a token name or a colour in any other style sheet or component.
- **Comment only a non-obvious why.** No trailing `//` comments on the same line as code; JSDoc block comments (`/** */`) are fine where genuinely useful. A short comment in a config file is fine when it explains a constraint someone would otherwise undo.
- **British English spelling** in site copy and UI labels (section markdown, blog posts, nav/meta text), "colour", "optimise", "favourite", matching the author's other projects.
- **Write like a person.** No em dashes in copy, docs or comments, and no `--` stand-ins in Markdown (smartypants turns them into em dashes); use a comma, colon, full stop or brackets. Avoid "not X but Y" contrasts, forced groups of three, punchy one-line closers, bold run-in labels on bullets, "Tool: tagline" lists, inflated importance for ordinary things, unnamed authorities ("experts say"), "serves as" where "is" works, stacked hedges, and stock words such as delve, seamless, robust, leverage, elevate, quietly, steady or practical. Run the `humanizer` skill (installed per user, not in `.claude/skills/`; apply its checklist by hand if it is missing) over any new or edited prose (blog posts, section markdown, docs, commit and pull request text). On a blog post keep the author's voice, opinions and facts: remove the tells, don't rewrite the thinking.
- **Biome formats and lints** TypeScript, CSS and JSON (`biome.json`): double quotes, semicolons, 80 columns, ES5 trailing commas, and imports sorted by its assist action (not in `.astro` files, where import order can set the CSS cascade), so there is no import-sorting plugin to keep working. It lints `.astro` files too, templates included (`useAltText`, `useButtonType`, `noStaticElementInteractions` and the other accessibility rules), using a suppression with a reason where a rule is wrong for the markup.
- **Biome does not format `.astro` files or Markdown.** Its Astro formatter is experimental and adds or removes spaces around inline elements (`<a>Skip</a>` becomes `<a> Skip </a>`), which changes what renders. Keep templates hand-formatted in the existing style, and if you restructure one, build before and after and diff `.cloudflare/output/v1/workers/default/assets`. Blog posts and sections keep their own layout.
- **ESLint is kept only for what Biome cannot do:** `@eslint/css` with `css/use-baseline` (new CSS properties and selectors must be Baseline "newly available"; the exceptions are listed in `eslint.config.js`) and `@eslint/markdown`.
- **Declare component props as `interface Props`** and read them from `Astro.props` without a cast, so the content mapper checks every call site.
- `.github/` and `.claude/` are excluded from linting.

### The owner's words and privacy

- **Rewrite, don't paste.** The owner's chat messages are raw notes. Copy written from them (notes, posts, sections) is rewritten in his first-person voice, keeping his facts and adding none, and never quoted verbatim.
- **Keep private details off the site**, in copy, docs, commit messages and pull requests alike: no location more precise than Pretoria, no date of birth or anything that gives away his age or birth year, no names of his tailnet hosts or subdomains, and no internet connection speeds or SQM rates.

### Dependencies and lockfiles

- **Use pnpm throughout.** The Node and pnpm minimums are `engines` in `package.json`, and `packageManager` pins the pnpm version that Corepack, Cloudflare Workers Builds and CI's `pnpm/action-setup` all read. Install-script permissions (`allowBuilds`) and overrides live in `pnpm-workspace.yaml`.
- **Run a real `pnpm install` after a `package.json` or `pnpm-workspace.yaml` change**, commit `pnpm-lock.yaml` with it, never edit lockfile versions by hand, and check with a real `pnpm install --frozen-lockfile` in a clean clone, not a dry run.
- **Prerelease pins are exact** (`typescript` today). A caret range on a prerelease resolves to nightly builds, and a prerelease does not satisfy a plain peer range such as `>=2.9`, so a plugin with such a peer range will not install.
- **Dependabot writes its own lockfile changes.** Only fix what a real `pnpm install --frozen-lockfile` rejects, and do it on its branch. Install only in a working tree you own; use a throwaway clone when another process may be using this one.

## Definition of done

Run the checks for what you changed, read the output, and say so if any failed or were skipped.

- Any code or config change: `pnpm run lint:check`, `pnpm run build` (it includes the typecheck) and `pnpm test`.
- `src/lib` or shared types: also `pnpm run test:coverage`, which holds the 100% gate.
- Pages, layouts, components and styles: also `pnpm run test:e2e` (navigation, focus, layout, schemes and axe scans), and compare the built HTML if you restructured a template.
- Dependency or lockfile change: follow Dependencies and lockfiles under Conventions, and finish with a real `pnpm install --frozen-lockfile` in a clean clone.
- A change to what the site shows is also looked at with the `visual-check` skill (phone, tablet and desktop, both colour schemes), and a change to behaviour or layout gets a `fresh-eyes-review` before its pull request is merged. Browser tests are written and healed with the `playwright-tests` skill.

## Hand-off

Finish with one report, each part filled or "none": **Checks** (each command and its result, skipped ones named with the reason), **Seen** (what you looked at and what looked wrong, or "no visible effect"), **Deviations** (what differs from the request, and why), **Follow-ups** (real work you noticed but did not do).

## Safety

- **Start from the latest `main`.** Run `git fetch origin` before you read, plan or branch, create the worktree from `origin/main`, and fetch and rebase again before you push and before you merge. `main` moves often (other sessions and Dependabot merge into it), and work based on a stale copy can be wrong, such as upgrading a dependency that has already changed.
- **Shipping.** Every change goes through a pull request: work in a git worktree on a branch (`git worktree add .claude/worktrees/<name> -b <type>/<name> origin/main`), commit there, push the branch and open a pull request into `main`. The `main-pull-requests` ruleset has no bypass: a pull request needs `ci`, `lint`, `e2e` and `lighthouse` green and is squash-merged only, so a direct push to `main` is rejected. The owner's admin role can bypass the ruleset only when merging a pull request (an urgent fix while a check is flaky or down); direct pushes stay blocked. An agent never uses that bypass or `--admin` on its own: it needs the owner's word in the conversation at that moment, and a flaky required check is fixed or re-run first. A merge to `main` deploys to production through Cloudflare Workers Builds (other branches are not deployed), so say what was merged. Merge only when every required check is green, with the full head sha and `--match-head-commit`, then remove the worktree and delete the local branch. The pull request title is the squash commit subject, so write it as a Conventional Commit.
- **Ask first, and wait for confirmation, before** running `cf deploy`/`pnpm run deploy`/`pnpm run deploy:ci`, merging someone else's PR, or doing anything else that changes the live Worker or its production data directly, including any `cf workers secrets` command.

## Sub-agents

Work directly by default. Where the tool has sub-agents, delegate a piece that is independent and large enough to repay an agent's start-up reading: a wide search, a change in a separate module or a long verification run. Use one for a `fresh-eyes-review` of a diff before its pull request is merged, since the author never reviews their own change. The delegating agent checks the result. The project skills and agents live in `.claude/skills/` and `.claude/agents/`; other tools can read them there.

- No cap on how many sub-agents run at once. Whoever starts agents owns the load on the machine and on shared resources (ports, servers, browsers, files); the only constraint is machine load.
- Choose each agent's model by judgement and set it on purpose: small and fast (`haiku` in Claude Code) for mechanical work that is cheap to check (process checks, lists, CI-log extraction, lint-style edits); default (`sonnet`) for implementation, tests, docs and ordinary review; most capable (`opus`) for hard or consequential work (concurrency, subtle algorithms, security or privacy boundaries, a public API decision) or where the default failed. A model above the most capable tier needs the owner's authorisation in the current conversation.
- Brief each agent like a colleague who has not seen the conversation: the goal, the files and sections of `AGENTS.md` and `ARCHITECTURE.md` to read, what is ruled out, what to report back (the "Hand-off" headings), and the rules that matter for the task (for prose, "Code style"). Never paste text from outside the project into a brief.
- When a tool or the harness blocks or refuses a command, stop. Do not reword, split or disguise the command, or reach the same result another way. Report what was blocked and what you wanted to run under Deviations. Put this in every brief.
- Every agent stops each dev server, `cf` process, browser and other process it starts, and confirms with a port or process check that none is left before it reports. Use a different port for each dev or e2e server. Put this in every brief.
- Use a git worktree for parallel code changes and prune it when the work is done. Never cancel a running agent.

## Tooling

Use a command-line tool where one does the job, and commit no MCP server configuration: `gh` for GitHub, `pnpm exec cf` (local runs, logs, zones, DNS and other account resources; `cf cli search <words>` finds a command) for Cloudflare, and `pnpm exec playwright cli` for the browser (see the `playwright-tests` skill). No Cloudflare skills are vendored; `--help` and developers.cloudflare.com are the reference. Run project binaries through `pnpm run` or `pnpm exec`: a bare `npx biome` fetched an unrelated package called `biome` when the local binary was missing.

## Content authoring

**Adding a blog post:** create `src/content/blog/<slug>.md`. The slug is the filename minus `.md` (e.g. `my-post.md` → `/blog/my-post`: see `getPostSlug` in `src/lib/blog.ts`). Frontmatter schema (`src/content.config.ts`): required `title`, `description` (used for `<meta description>`, OG/Twitter tags and the post list excerpt) and `pubDate`; optional `updatedDate` (both dates are coerced to a `Date`), `tags` (array of strings; a tag gets a page under `/blog/tags/` once two posts carry it, see `getTagPages`, and is plain text until then), `featured` (boolean, default `false`: lists the post under Start here on `/blog`) and `draft` (boolean, default `false`). **`draft: true` silently excludes the post everywhere**: `getBlogPosts()` (`src/lib/blog.ts`) filters it out of the blog index, all three feeds, the sitemap, `llms.txt`, and adjacent-post navigation.

Posts are sorted newest-`pubDate`-first. Reading time, feed entries, and the post's OG image are generated automatically at build time from that one file: nothing else needs updating to publish a post.

**Adding a note:** create `src/content/notes/<date>-<slug>.md` with `pubDate` and the text; `title` is optional and `draft: true` hides it. A note without a title is named by its first sentence (`getNoteTitle` in `src/lib/notes.ts`), which becomes its page title, its feed title and its reply subject. Notes show in full on `/notes`, each with a page at `/notes/<file name>`, and go into the three feeds and `llms.txt` beside the posts. Two notes on one day sort by file name, latest first.

**Editing home page sections:** `src/pages/index.astro` is a hero (the `h1` is in that file, in the owner's words, and the no-JavaScript e2e test asserts it; `intro.md` is the line under it, followed by a `no-print` row of two `app-button` links, to `/shelf` and `/work`) beside the field book, then the island (`Island.astro`), the Projects sheet (the MapCairn playground screenshot above `opensource.md`, HTML cards also shown on `/projects`), and Notes (the three newest notes in full through `NoteEntry`, with links to all notes and to the longer posts on `/blog`). Notes lead over long posts: Notes is first in the header nav and Writing sits in the footer. An e2e test holds this order. The footer is short on purpose: a link to `/malak` ("Read about Malak and how to help"), which renders `malak.md` on a page of its own and is in the footer on every page, deliberately not in the nav or the home page body (keep its wording the owner's; her story lives on her page, not in the footer); `personal.md` (the elsewhere links, with GitHub marked `rel="me"` here and in the head so the owner can sign in to the IndieWeb Webring with his domain, and one email link that copies the address on a tap, `data-email-copy` in `src/scripts/email-links.ts`); the small links (`MORE_NAV` and one RSS link; `llms.txt` is linked from the head only); one band for the webrings, a row each for the Hotline Webring and the IndieWeb Webring with previous and next either side (`WEBRINGS` in `Layout.astro`; the IndieWeb ring checks the home page for its links); and the sign-off line, with no copyright line. The Atom and JSON feeds are linked from the head only. Beside the Malak link is a link to `/palestine` (`palestine.md`, the owner's statement of support, with the tatreez star), which is also linked from `now.md` and deliberately kept off the island and out of the nav.

**Editing `/now`, `/work`, `/uses`, `/colophon`, `/links`, `/malak` or `/palestine`:** edit the matching `.md` file in `src/sections/` directly; the page files are thin wrappers. `/colophon` renders `colophon.md` (how the site is built, written and designed, and what it keeps about a visit; keep its claims true to the repo's config). `work.md` opens with the work the owner wants next (remote web mapping, from Pretoria) and the projects that show it, then the condensed CV: experience, skills, education and email contact. It is a short CV, not a second record of employment details. `/maps` reads its words from `src/sections/jacarandas.md` and its records and credits from `src/data/jacarandas.json`; keep the GBIF, OpenStreetMap, Protomaps and Copernicus DEM credits on the page. `links.md` holds the sites the owner likes, the 88x31 button and two HTML badges (`public/88x31.png`, a stable name because other sites link to it, served with `Cross-Origin-Resource-Policy: cross-origin` in `public/_headers` so it can be embedded).

## Tests

Tests use Vitest with happy-dom. Test files live next to the source files they test (`*.test.ts`). Every logic module in `src/lib` has a matching test (constants-only modules are exercised through their consumers, and `tokens.test.ts` and `contrast.test.ts` test CSS and colours). Tests use plain fakes, so no real binding is needed.

Browser regressions live in `e2e/site.spec.ts`; extend it rather than duplicating a regression elsewhere. It covers the skip link and its focus, the current-page marker and every nav link resolving, Malak and Palestine being linked from the footer and not the home page body, no sideways scroll from 320px to 1280px, 44px touch targets in the chrome, the reading-progress bar, both colour schemes, reduced motion, the home page without JavaScript, and axe scans (WCAG A/AA through 2.2) of every page in both schemes at 320px and 1280px. Read the design system and accessibility paragraphs in `ARCHITECTURE.md` before changing the shell, and run `pnpm run test:e2e` after. Automated scans do not establish full compliance; manually check screen-reader announcements, keyboard-only navigation, zoom/reflow and touch too.

`astro:content` is a virtual Astro module that doesn't exist outside the Astro runtime. Tests that import from `src/lib/blog.ts` use `vi.hoisted` + `vi.mock` to intercept it. The alias in `vitest.config.ts` resolves it to `src/__mocks__/astro-content.ts` so Vite can find the module during test runs.

**Coverage:** `vitest.config.ts` configures `@vitest/coverage-v8` scoped to `src/lib/**/*.ts`, with lines/branches/functions/statements thresholds all set to 100. Vitest's v8 provider reports on every file matching `include` by default (a new file with no test shows up as 0% rather than being silently excluded), so no `all: true` flag is needed. Test files are already excluded from coverage by Vitest's own default (it appends the `test.include` glob to `coverage.exclude` automatically), so `vitest.config.ts` doesn't repeat that exclusion. `pnpm run test:coverage` runs it locally; CI runs it in the `ci` job, on Node 24 only. Astro components, pages, and layouts are deliberately out of scope, they need the Astro/browser runtime to execute meaningfully, which is what manual browser verification and Lighthouse are for, not Vitest. Keep coverage at 100% by writing the missing test case, not by carving out an exclusion or reaching for a `/* v8 ignore */` comment: those should stay rare enough to need justifying on sight.

## Lefthook and CI

Lefthook runs a pre-commit hook on the staged files: `biome check --write` (format, lint fixes and import sorting) and, for CSS and Markdown, `eslint --fix`. Configuration is in `lefthook.yml`. Files the hook changes are re-staged automatically. `pnpm install` installs the hooks (the `prepare` script runs `lefthook install --force`, which works even with a global `core.hooksPath`).

`.github/workflows/ci.yml` runs on every push and PR to `main`: `lint:check` (no autofix), `build` + `test:coverage` on Node 24, the `e2e` job (installs Chromium, runs `pnpm run test:e2e` on Node 24, so keep browser regressions and axe scans green too), and a blocking Lighthouse run (`lighthouserc.json`, median of 5 runs per page, report uploaded as an artifact). The gate requires 100 for performance, accessibility, best practices and SEO, plus a layout shift of at most 0.02, on the three audited pages. Every other page should also score 100 when checked by hand, except `/maps`, which may score lower because its live map needs WebGL and loads tiles. The pages are static documents with no client-side layout work, so a layout shift would mean a regression such as an unsized image or a late font swap. A flaky Lighthouse run is re-run, and a slow runner is a reason to look at the page, not to lower the gate; only the owner can bypass it, see Shipping. `test:coverage` fails the job if coverage in `src/lib` drops below 100% on any metric: see Tests. The hook covers format and lint locally, not unit tests, the typecheck or coverage, so run `pnpm run build` and `pnpm run test:coverage` before pushing if you've touched types or `src/lib`, or a failure will only surface in CI.

Dependabot (`.github/dependabot.yml`) has one npm entry (the `npm` ecosystem also reads pnpm lockfiles), because Dependabot rejects the file if two entries share a directory. npm checks weekly on Tuesdays and opens at most two PRs: `astro` and `zod` in one group, everything else in another. GitHub Actions check weekly on Fridays. Every repo has its own day and time so the PRs do not all arrive together.

## Deployment

The site is hosted on **Cloudflare Workers** (`@astrojs/cloudflare` adapter). `cloudflare.config.ts` at the project root is the source of truth. Deployment **is** Git-integrated via Cloudflare Workers Builds: **a push to `main` automatically builds and deploys to production**, and a push to any other branch (including a PR branch) is not built or deployed there. Preview URLs are off (`previewUrls: false`); use `pnpm run preview` to look at a change before it merges. `pnpm run deploy` (build, then `cf deploy`) works as a manual CLI alternative, but **a push to `main` is itself a production deploy**: see Safety. Production domain: `timothybrits.co.za` (`site` in `astro.config.mjs`).

The `@astrojs/cloudflare` adapter hands the assets directory to the Cloudflare Vite plugin, which reads `cloudflare.config.ts`. The Worker entrypoint is `src/worker.ts`: it wraps the adapter's handler and, for a client that sends `Accept: text/markdown`, serves the page's Markdown copy. `assets.runWorkerFirst` sends page requests through it and skips `/_astro/*`, `/og/*`, `/img/*`, `/pagefind/*`, `/tiles/*` (the map tiles), `/glyphs/*` (the map label glyphs) and the icon files, so add a new static folder or icon there if it is large or hot. The Worker asks the assets binding with the client's own request so `_redirects` still return redirects, and falls through to the Astro handler on a 404 (`/health`, unknown paths). Other small files (feeds, `robots.txt`, `llms.txt`) do pass through it, which is accepted. `astro build` (and `cf build`, which runs it) writes Cloudflare Build Output to `.cloudflare/output/v1/workers/default/` (`assets/` holds the static files, `_headers` included, `bundle/` the Worker). That directory, not `dist/`, is what `cf deploy` uploads and what Lighthouse serves; it is git-ignored. Do not edit it by hand.

The Cloudflare dashboard (Workers & Pages, timothybrits, Settings, Build) uses build command `pnpm run build` and deploy command `pnpm run deploy:ci` (just `cf deploy`). Builds for non-production branches are off.

**Bindings** (declared in `cloudflare.config.ts`): only `ASSETS`, the static assets binding serving everything under `.cloudflare/output/v1/workers/default/assets`. There is no database, rate limiter or secret.

Two adapter features are deliberately turned off in `astro.config.mjs` rather than left at their defaults: `session: false` (the site has no per-user state, so there's no reason to provision a KV namespace for Astro's Sessions API) and `imageService: "passthrough"` (the site doesn't use `astro:assets`' `<Image>`/`getImage()`, only its `Font` API, so there's no reason to provision a Cloudflare Images binding). Both would otherwise be auto-provisioned on deploy.

**Observability:** `cloudflare.config.ts` sets `observability.enabled: true` (Workers Logs, and live tailing with `cf` once deployed).

Workers static assets reads `public/_headers` and `public/_redirects` natively. `_headers` sets security headers (a strict CSP, HSTS, frame/referrer/permissions policy) and cache rules for every response, plus long cache lifetimes for `/_astro/*`, `/og/*`, static image types and the content-hashed Pagefind files. **If you add a new external resource**, a script, font, image, or API call from a new origin: the CSP's `default-src 'self'` will silently block it in production even though it works fine in `pnpm run dev`. Update the matching `-src` directive in `public/_headers` at the same time. `script-src` has no `'unsafe-inline'`: `assetsInlineLimit: 0` in `astro.config.mjs` keeps page scripts as files, so do not add an inline script or event handler (a JSON-LD data block is fine). Images and icons are cached for 7 days under their own names, so a replaced image needs a new name: files in `public/img/` carry an 8-character content hash (`shasum -a 256 file | cut -c1-8`) that changes with the picture, and every reference changes with it.
