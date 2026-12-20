#!/usr/bin/env bash
# Fast local checks (about 10 seconds): lint, typecheck and unit tests.
# The build, coverage gate, Playwright and Lighthouse stay in CI (.github/workflows/ci.yml).
set -u
cd "$(dirname "$0")/.." || exit 1

if [ ! -d node_modules ]; then
  pnpm install --frozen-lockfile || exit 1
fi

failed=()
run() {
  local name=$1
  shift
  echo "== $name" >&2
  "$@" >&2 || failed+=("$name")
}

run "lint:check" pnpm run lint:check
run "typecheck" pnpm run typecheck
run "test" pnpm test

if [ ${#failed[@]} -gt 0 ]; then
  echo "Failed checks: ${failed[*]}" >&2
  exit 1
fi
echo "All checks passed" >&2
