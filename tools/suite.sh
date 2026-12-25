#!/bin/sh
# The whole suite, in parallel.
#
# Run one after another it takes 299 seconds - long enough that a run plus a commit exceeded a two-minute
# window and had to be pushed into the background, which left a commit unconfirmed for two iterations.
# The checks are independent of each other (each builds its own World from a seed and reads files; none
# writes), so there is no reason to wait for one before starting the next. The slowest single check is
# wildlife.mjs - WHICH IS NOW 12 min 57 s, not the 43 s this line used to claim. Measured alone on a
# quiet machine, 604 s of CPU; kestrel is 7 min 08 s. Those two are the floor this can reach.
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
# HOW MANY AT ONCE IS NOT OUR DECISION ALONE. This used to be one job per core, which on this Mac
# is 10 - and with several suites going that became 46 node programs holding 13.6 GB, swap at 9.8 of
# 10 GB, and another application on this machine (BogoFlix) reduced to six frames a second and
# four-minute page loads. Its session asked us to cap ourselves and its user agreed. tools/budget.sh
# is that cap: 3 while BogoFlix is in use, 6 otherwise. A hard limit in the runner, not a reminder.
JOBS=$(sh tools/budget.sh cap 2>/dev/null || echo 4)
echo "suite: $JOBS at a time · $(sh tools/budget.sh why 2>/dev/null)"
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
# ---------------------------------------------------------------------------------------------
# ONE SUITE AT A TIME. See MACHINE.md.
#
# This script clears $OUT and writes its failing list there, so two runs at once WIPE AND
# INTERLEAVE EACH OTHER'S LOGS and every failing list read off one is a mixture of several runs.
# That is not theoretical: five concurrent runs were measured on 2026-12-24 (oldest 2 h 25 m, load
# average 42), and a check was reported broken off such a list while passing perfectly on its own.
# It also costs a core per job per run, which is why Chrome stopped starting at all.
#
# mkdir is atomic on every filesystem that matters, so it is the lock.
LOCK=tools/.out/suite.lock
mkdir -p tools/.out
if ! mkdir "$LOCK" 2>/dev/null; then
  HELD=$(cat "$LOCK/pid" 2>/dev/null || echo '?')
  if [ "$HELD" != '?' ] && kill -0 "$HELD" 2>/dev/null; then
    AGE=$(ps -o etime= -p "$HELD" 2>/dev/null | tr -d ' ')
    echo "suite: another run is already going (pid $HELD, running $AGE)." >&2
    echo "  Two suites wipe each other's logs and neither result can be trusted - MACHINE.md." >&2
    echo "  Run the single checks that bear on your change instead: node tools/<name>.mjs" >&2
    exit 2
  fi
  echo "suite: clearing a stale lock (pid $HELD is gone)" >&2
  rm -rf "$LOCK"; mkdir "$LOCK" || exit 2
fi
echo $$ > "$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT HUP INT TERM
# ---------------------------------------------------------------------------------------------
# REAP BEFORE YOU RUN. Thirty-six orphaned checks were found hung for 5 to 23 hours on 2026-12-24,
# half of every node process on the machine, because nothing in this repo times out. Starting a
# fresh suite on top of that is how the load average reached 42.
node tools/reap.mjs --kill >/dev/null 2>&1 || true
# ---------------------------------------------------------------------------------------------
# A PER-CHECK WATCHDOG, because `timeout` does not exist on this Mac and neither does gtimeout.
# THE CEILING IS SET BY MEASUREMENT, and the first value was wrong. 600 s looked generous against a
# header claiming the slowest check was 43 s - a figure that had gone stale by a factor of eighteen.
# wildlife.mjs takes 12 min 57 s alone on a quiet machine and kestrel 7 min 08 s, so 600 s KILLED TWO
# HONEST CHECKS in the first central run, correctly reporting that they had asserted nothing. 1200 s
# is twice the slowest real check. The cost of that is real and worth naming: a genuinely hung check
# now burns a core for twenty minutes before the watchdog takes it, instead of ten.
#
# A WATCHDOG THAT FIRES HAS NOT FOUND A BUG. It is recorded as TIMED OUT, separately from the
# failures, and the report says "nothing was asserted" - which is deliberately not the sentence a
# failure gets. Conflating the two is how a check starts lying, and this repo has an incident log
# full of checks that passed while watching nothing.
SUITE_LIMIT="${SUITE_LIMIT:-1200}"
rm -rf "$OUT"; mkdir -p "$OUT"
export OUT SUITE_LIMIT
# The runner is a FILE, not an inline string. BSD xargs here refuses a long command line, and when
# it does it runs NOTHING and says so on stderr only - the first version of this watchdog tripped
# that and the suite cheerfully reported "all pass" having executed no checks at all. See the note
# at the top of tools/run-one.sh.
printf '%s\n' "$LIST" | xargs -P "$JOBS" -I{} sh tools/run-one.sh {}
# AND THEN PROVE IT RAN. Every check on the list must have left a log, or this was not a suite run
# and must not read like one. A green suite that executed nothing is the worst output this script
# can produce, and it has produced one: BSD xargs here refuses a long command line, and when it
# does it runs NOTHING, says so on stderr only, and exits 0.
MISSING=''
for f in $LIST; do
  b=$(basename "$f")
  [ -f "$OUT/$b.log" ] || MISSING="$MISSING $b"
done
if [ -n "$MISSING" ]; then
  echo "suite: these checks on the list left no log, so THE RUN DID NOT HAPPEN -" >&2
  echo "  this is neither a pass nor a failure:$MISSING" >&2
  echo "  xargs refusing a long command line does exactly this, silently and with exit 0." >&2
  echo "  MACHINE.md · tools/run-one.sh" >&2
  exit 2
fi
# A log for something that is NOT on the list means another process is writing into this directory
# at the same time, which is the concurrent-suite problem the lock exists to prevent - but a run
# started before the lock existed, or one forced past it, still gets in. Say so rather than folding
# a stranger's results into these.
STRAY=$(ls "$OUT"/*.log 2>/dev/null | grep -c .)
if [ "$STRAY" -ne "$N" ]; then
  echo "suite: $STRAY logs are here but only $N checks were listed - ANOTHER RUN IS WRITING INTO" >&2
  echo "  $OUT at the same time. Its logs and this run's are now mixed and neither can be trusted;" >&2
  echo "  a check has already once been reported broken off such a mixture while passing on its" >&2
  echo "  own. Find it (ps -eo pid,etime,args | grep 'node tools/') and let it finish. MACHINE.md." >&2
  exit 2
fi
if [ -s "$OUT/timedout" ]; then
  NT=$(grep -c . "$OUT/timedout")
  T=$(sort "$OUT/timedout" | sed 's/\.mjs$//' | tr '\n' ' ')
  { echo "TIMED OUT after ${SUITE_LIMIT}s - NOTHING WAS ASSERTED by these, which is not the same as failing:"
    echo "  $T"
    echo "  A check that hangs is worse than a red one: it burns a core until someone notices and"
    echo "  it proves nothing either way. Give it its own watchdog - MACHINE.md, tools/thumbreach.mjs."
    echo
  } >> "$OUT/timedout.txt"
  cat "$OUT/timedout.txt"
fi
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
  [ -s "$OUT/timedout" ] && cat "$OUT/timedout.txt" >> "$REPORT"
  echo "FAILED ($NF of $N): $F"
  [ -s "$OUT/timedout" ] && echo "TIMED OUT ($(grep -c . "$OUT/timedout") of $N, nothing asserted): $(sort "$OUT/timedout" | sed 's/\.mjs$//' | tr '\n' ' ')"
  echo "every log kept in $OUT/ · full report: $REPORT"
  exit 1
fi
# A timeout is not a pass. Nothing was asserted, so the suite cannot say the tree is good.
if [ -s "$OUT/timedout" ]; then
  NT=$(grep -c . "$OUT/timedout")
  cp "$OUT/timedout.txt" "$REPORT"
  echo "suite: $N checks, 0 failed, $NT TIMED OUT after ${SUITE_LIMIT}s - nothing was asserted by those, so this is NOT a pass"
  echo "every log kept in $OUT/ · full report: $REPORT"
  exit 1
fi
echo "suite: $N checks, all pass" | tee "$REPORT"
echo "all $N pass · logs in $OUT/"
