#!/usr/bin/env bash
# Stop hook: run scripts/check.sh when the tree has changes, so Claude fixes failures before finishing.
# Exit 2 makes Claude see stderr and continue; it gives up after 3 consecutive failures.
cd "$CLAUDE_PROJECT_DIR" || exit 2

[ -z "$(git status --porcelain)" ] && exit 0

key=$(printf '%s' "$CLAUDE_PROJECT_DIR" | cksum | cut -d' ' -f1)
counter="${TMPDIR:-/tmp}/claude-stop-failures-$key"

if bash scripts/check.sh >&2; then
  rm -f "$counter"
  exit 0
fi

count=$(($(cat "$counter" 2>/dev/null || echo 0) + 1))
if [ "$count" -ge 3 ]; then
  rm -f "$counter"
  echo "Checks still failing after 3 attempts; stopping the check loop." >&2
  exit 0
fi
echo "$count" >"$counter"
echo "Checks failed" >&2
exit 2
