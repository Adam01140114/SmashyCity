#!/bin/sh
# The whole suite, in parallel.
#
# Run one after another it takes 299 seconds - long enough that a run plus a commit exceeded a two-minute
# window and had to be pushed into the background, which left a commit unconfirmed for two iterations.
# The checks are independent of each other (each builds its own World from a seed and reads files; none
# writes), so there is no reason to wait for one before starting the next. The slowest single check is
# wildlife.mjs at 43 s, which is the floor this can reach.
#
#   sh tools/suite.sh          every check
#   sh tools/suite.sh rail     only the ones whose name contains "rail"
cd "$(dirname "$0")/.." || exit 1
PICK="${1:-}"
# SOME FILES IN HERE ARE TOOLS, NOT CHECKS. The suite used to run every tools/*.mjs, so it ran the
# instruments too: look.mjs with no arguments LAUNCHES A HEADLESS BROWSER, and the suite was one of
# the things filling this machine with Chromes. They also "failed" every run, because a tool with no
# arguments exits non-zero, which trained everyone to read past a red suite. A tool declares itself
# by putting the word TOOL in a comment on one of its first three lines; the rest are checks.
LIST=$(ls tools/*.mjs | { [ -n "$PICK" ] && grep -- "$PICK" || cat; } | while read -r f; do
  head -3 "$f" | grep -q '^//.*\bTOOL\b' || echo "$f"
done)
N=$(printf '%s\n' "$LIST" | grep -c .)
JOBS=$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)
OUT=$(mktemp -d)
printf '%s\n' "$LIST" | xargs -P "$JOBS" -I{} sh -c '
  f="{}"; b=$(basename "$f")
  if node "$f" >"'"$OUT"'/$b.log" 2>&1; then :; else echo "$b" >>"'"$OUT"'/failed"; fi
'
if [ -s "$OUT/failed" ]; then
  echo "suite: $N checks, FAILED:"
  while read -r b; do
    echo "  --- $b"
    grep -m1 -E 'AssertionError|Error:' "$OUT/$b.log" | sed 's/^/      /'
  done < "$OUT/failed"
  rm -rf "$OUT"; exit 1
fi
echo "suite: $N checks, all pass"
rm -rf "$OUT"
