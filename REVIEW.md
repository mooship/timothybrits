# Review instructions

- A change that breaks accessibility, the strict CSP in `public/_headers`, the 100% coverage gate in `src/lib`, or the Lighthouse gate is always Important.
- Back every claim about behaviour with file:line evidence.
- Say when a bug is part of a pattern that appears elsewhere in the repo.
- Skip lockfiles, generated code (`.cloudflare/`, `.astro/`) and anything CI already checks (lint, typecheck, unit tests, build, e2e, Lighthouse).
- Style and naming are Nits; report at most five.
