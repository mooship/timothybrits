---
name: verify
description: See a change working from a fresh clone, headless, with the site's own content only. Use to confirm a change in the running site or the quick checks before pushing. For screenshots and a look at the design, use visual-check instead.
---

# Verify

1. Install: `pnpm install --frozen-lockfile`.
2. Fast checks: `bash scripts/check.sh` (lint, typecheck, unit tests; about 10 seconds). It must exit 0.
3. Run the built site on a free port (check with `lsof -nP -iTCP:5190 -sTCP:LISTEN` first): `pnpm run preview --port 5190 --host 127.0.0.1 --ignore-lock` in the background, and note the PID so you stop only your own process.
4. Exercise the changed part: `curl -si http://127.0.0.1:5190/<path>` (or `-H 'Accept: text/markdown'` for the Markdown copy), and check status, headers and body.
5. Try something that should fail, such as `/no-such-page` (expect 404) or a post marked `draft` (expect it absent from `/blog` and the feeds).
6. Show the command output in your report, then stop the preview server.

There is no test data to load: the site has no database or secrets. For a visible change, continue with the `visual-check` skill.
