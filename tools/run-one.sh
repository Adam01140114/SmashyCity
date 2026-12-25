#!/bin/sh
# ONE CHECK, WITH A WATCHDOG ON IT. Called by tools/suite.sh through xargs, once per check.
#
# This lives in its own file rather than inside the xargs `sh -c` string, and that is not tidiness.
# BSD xargs on this Mac refuses a command line past a limit, and the first version of the watchdog
# pushed it over: xargs printed "command line cannot be assembled, too long", RAN NOTHING AT ALL,
# and the suite went on to report "1 checks, all pass" - a green suite that had executed no checks.
# Which is precisely the failure this watchdog exists to prevent, arriving by a different door.
# suite.sh now also counts the logs against the number of checks, so a silent xargs cannot pass.
#
# $1 the check, $OUT the log directory, $SUITE_LIMIT the ceiling in seconds.
#
# `timeout` does not exist on this Mac and neither does gtimeout, so the watchdog is a background
# sleep that kills the check and is itself killed if the check finishes first. SIGKILL comes back
# from `wait` as 137, which is how the caller tells a watchdog from a verdict: a check that times
# out ASSERTED NOTHING, and that is not the same as failing. See MACHINE.md.
f="$1"
b=$(basename "$f")
# RE-CHECKED BEFORE EVERY SINGLE PROGRAM, not once per batch. Memory pressure changes while a run
# is going - 46 of these once held 13.6 GB between them and pushed swap to 9.8 of 10 GB, which is
# what made another application on this Mac unusable. A batch-level check would have waved all 46
# through on the strength of how the machine looked before the first one started. tools/budget.sh.
sh tools/budget.sh wait
node "$f" >"$OUT/$b.log" 2>&1 &
np=$!
( sleep "$SUITE_LIMIT"; kill -9 $np 2>/dev/null ) >/dev/null 2>&1 &
wp=$!
wait $np
rc=$?
kill $wp 2>/dev/null
if [ "$rc" -eq 137 ]; then
  echo "$b" >>"$OUT/timedout"
  echo "" >>"$OUT/$b.log"
  echo "[suite] killed after ${SUITE_LIMIT}s - NOTHING WAS ASSERTED by this check" >>"$OUT/$b.log"
# EXIT 3 IS A CHECK SAYING THE SAME THING ABOUT ITSELF. A pure-node sweep cannot be stopped by a
# setTimeout - the event loop never turns while it runs - so tools/deadline.mjs runs one on a worker
# thread and holds the clock on the empty main thread, and that budget exits 3 (the code abshot.mjs
# and stuntshots.mjs already use for a watchdog). Filing a 3 under `failed` would be the conflation
# the 137 branch above
# exists to prevent, arriving from the other side: a budget that fires ASSERTED NOTHING and must not
# be reported as a verdict on the game. MACHINE.md rule 2.
elif [ "$rc" -eq 3 ]; then
  echo "$b" >>"$OUT/timedout"
  echo "" >>"$OUT/$b.log"
  echo "[suite] ran out of its OWN budget (exit 3) - NOTHING WAS ASSERTED by this check" >>"$OUT/$b.log"
elif [ "$rc" -ne 0 ]; then
  echo "$b" >>"$OUT/failed"
fi
exit 0
