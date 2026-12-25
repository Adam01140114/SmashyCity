#!/bin/sh
# HOW MANY CHECKS MAY RUN AT ONCE, AND WHETHER ANY MAY START RIGHT NOW.
#
# This Mac is not ours alone. On 2026-12-24 about 46 `node tools/*.mjs` programs started at once,
# held roughly 13.6 GB between them, and took the machine to load 40-60 with swap nearly full
# (9.8 of 10 GB). Another application on this machine - BogoFlix - was in use at the time: its
# searches took over four minutes to open a page and a recording ran at about six frames a second.
# Its session asked, and its user agreed, that we cap ourselves. This file is that cap.
#
# It is a HARD LIMIT IN THE RUNNER, not a line in a document somebody has to remember, because the
# whole lesson of MACHINE.md is that a rule nobody can break beats a rule everybody has to recall.
#
#   sh tools/budget.sh cap     how many checks may run at once: 3 if BogoFlix is in use, else 6
#   sh tools/budget.sh ok      exit 0 if there is memory headroom to start one more, else 1
#   sh tools/budget.sh wait    block until there is, then return
#   sh tools/budget.sh why     one line saying what the machine looks like now
#
# BogoFlix is IN USE if either endpoint answers with something in it: a player on 7777, or a room
# on 8766 (a recording or a search). --max-time 1 so this costs nothing when it is not running.
# A diagnostic is not free on a loaded machine either: `ps aux` was measured at over 120 s at load
# 120, so everything here is a fixed-cost read, never a process sweep.

BUSY_CAP=3        # BogoFlix in use
IDLE_CAP=6        # otherwise
SWAP_CEIL_GB=6    # start nothing new above this much swap in use
FREE_FLOOR=10     # nor below this percentage of memory free
WAIT_CEIL=1200    # see the note on bounding the wait, below

busy() {
  for u in http://127.0.0.1:7777/api/players http://127.0.0.1:8766/rooms; do
    body=$(curl -s --max-time 1 "$u" 2>/dev/null) || continue
    # anything other than an empty list/object means somebody is using it
    case "$(printf '%s' "$body" | tr -d ' \n\r\t')" in
      ''|'[]'|'{}'|'null') ;;
      *) return 0 ;;
    esac
  done
  return 1
}

swap_gb() {
  # vm.swapusage: "total = 10240.00M  used = 9801.50M  free = 438.50M"
  sysctl -n vm.swapusage 2>/dev/null | sed -n 's/.*used = \([0-9.]*\)M.*/\1/p' |
    awk '{printf "%.2f", $1/1024}'
}

free_pct() {
  # pages free + inactive + speculative, over the total, from vm_stat - no process sweep
  vm_stat 2>/dev/null | awk '
    /page size of/   {gsub(/[^0-9]/,"",$8); ps=$8}
    /Pages free/     {gsub(/[^0-9]/,"",$3); free=$3}
    /Pages inactive/ {gsub(/[^0-9]/,"",$3); inact=$3}
    /Pages specul/   {gsub(/[^0-9]/,"",$3); spec=$3}
    /Pages active/   {gsub(/[^0-9]/,"",$3); act=$3}
    /Pages wired/    {gsub(/[^0-9]/,"",$4); wired=$4}
    /occupied by compressor/ {gsub(/[^0-9]/,"",$5); comp=$5}
    END {
      avail = free + inact + spec
      total = avail + act + wired + comp
      if (total <= 0) { print 100; exit }
      printf "%d", (avail*100)/total
    }'
}

case "${1:-cap}" in
  cap)
    if busy; then echo "$BUSY_CAP"; else echo "$IDLE_CAP"; fi
    ;;
  why)
    b=no; busy && b=yes
    echo "BogoFlix in use: $b · swap used $(swap_gb)GB (ceiling ${SWAP_CEIL_GB}) · memory free $(free_pct)% (floor ${FREE_FLOOR}%) · cap $( busy && echo $BUSY_CAP || echo $IDLE_CAP )"
    ;;
  ok)
    sw=$(swap_gb); fr=$(free_pct)
    [ -z "$sw" ] && sw=0
    over=$(awk -v s="$sw" -v c="$SWAP_CEIL_GB" 'BEGIN{print (s>c)?1:0}')
    [ "$over" = 1 ] && exit 1
    [ "$fr" -lt "$FREE_FLOOR" ] && exit 1
    exit 0
    ;;
  wait)
    # BOUNDED ON PURPOSE. An unbounded wait is a new way to hang for ever, and this repo spent a
    # whole session clearing processes that hung for ever - see MACHINE.md. So: wait, say so, and
    # after WAIT_CEIL seconds go anyway with a loud line, because a suite that silently never
    # finishes is worse than one that runs under pressure and tells you it did.
    t=0
    while ! sh "$0" ok; do
      if [ "$t" -ge "$WAIT_CEIL" ]; then
        echo "budget: still no headroom after ${WAIT_CEIL}s - going ahead anyway, ONE AT A TIME." >&2
        echo "  $(sh "$0" why)" >&2
        echo "  Treat any timing from this run as worthless." >&2
        exit 2
      fi
      [ "$t" = 0 ] && echo "budget: waiting for memory headroom · $(sh "$0" why)" >&2
      sleep 10
      t=$((t+10))
    done
    exit 0
    ;;
  *)
    echo "usage: sh tools/budget.sh [cap|ok|wait|why]" >&2; exit 2 ;;
esac
