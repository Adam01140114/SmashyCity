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
# The logs are KEPT, and the summary ends with the two lines that matter most.
#
# This used to mktemp a directory, grep ONE line out of each failing log, and then delete the lot.
# Both halves of that were wrong, and together they cost most of a session's triage:
#
#   * node prints a bare assert() as "The expression evaluated to a falsy value:", a BLANK line, and
#     THEN the expression. A one-line grep therefore reported the same useless sentence for every
#     bare assert in the repository - it never once said which assertion, in which file, on which
#     line. Twenty-five failures came back indistinguishable.
#   * Deleting the logs meant the only way to see an assertion was to run the check again, single,
#     by hand - and a reader watching through "| tail -3" saw three lines of a 50-line list, with no
#     hint that the rest existed.
#
# So: every log is kept under tools/.out/suite/, each failure's entry carries the assertion text and
# the first stack frame inside this project, and the LAST TWO LINES are the whole failing list and
# the path to the full report. Anyone reading only the tail of this script's output still learns
# what failed and where to read about it.
OUT=tools/.out/suite
rm -rf "$OUT"; mkdir -p "$OUT"
printf '%s\n' "$LIST" | xargs -P "$JOBS" -I{} sh -c '
  f="{}"; b=$(basename "$f")
  if node "$f" >"'"$OUT"'/$b.log" 2>&1; then :; else echo "$b" >>"'"$OUT"'/failed"; fi
'
REPORT="$OUT/report.txt"
if [ -s "$OUT/failed" ]; then
  F=$(sort "$OUT/failed" | sed 's/\.mjs$//' | tr '\n' ' ')
  NF=$(grep -c . "$OUT/failed")
  { echo "suite: $N checks, $NF FAILED"
    echo
    while read -r b; do
      echo "--- $b"
      # The message, whatever shape it has, then the expression (two lines below a bare assert),
      # then the first frame that is in this project rather than in node's own internals.
      # A check that refuses to prove nothing does not throw - it prints a sentence and exits 1
      # (apron: "only 9 airport chunks found, so this proves little"). Matching only on the word
      # Error lost those entirely: they appeared in the failing list with NO text under them, which
      # reads exactly like the phantom a killed process leaves. So fall back to the last line.
      if grep -q -E 'AssertionError|Error:' "$OUT/$b.log"; then
        grep -m1 -E 'AssertionError|Error:' "$OUT/$b.log" | sed 's/^/    /'
        grep -m1 -E '^ +(assert|throw)' "$OUT/$b.log" | sed 's/^ */    /'
        grep -m1 -E '^ +at .*/(tools|city)/' "$OUT/$b.log" | sed 's/^ */    /'
      else
        echo "    exited non-zero without throwing; last line was:"
        grep -v '^[[:space:]]*$' "$OUT/$b.log" | tail -1 | sed 's/^/    /'
      fi
      echo
    done < "$OUT/failed"
  } > "$REPORT"
  cat "$REPORT"
  echo "FAILED ($NF of $N): $F"
  echo "every log kept in $OUT/ · full report: $REPORT"
  exit 1
fi
echo "suite: $N checks, all pass" | tee "$REPORT"
echo "all $N pass · logs in $OUT/"
