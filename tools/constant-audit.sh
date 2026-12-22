#!/bin/bash
# Find constants that nothing is pinning.
# ---------------------------------------------------------------------------------------------------
# A check that compares a measured value against the same constant that produced it cannot see that
# constant change - it moves with the code. This bit four times in one night (TIES, REACH, HUT, RISE),
# each time only found by chance while mutation-testing something else. This finds them all at once:
# triple every exported scalar in a module and report the ones its check does not notice.
#
#   bash tools/constant-audit.sh rail rail
#
# First run over the modules written on 22 Dec found nine: rail GAUGE, SPANS and RAILTOP, canal BANK,
# chocolate EDGE, obsidian EDGE and FACETS, glasswater FALLY and STRANDS. The worst was FALLY - the
# waterfall could move 2.4 km up the coast and every assertion still passed, because the check measured
# the ground wherever FALLY was rather than asserting it was at Glasswater Falls.
# Perturb every exported scalar constant in a module and see whether its check notices.
# A constant nothing notices is a constant nothing is pinning.
mod="$1"; chk="$2"
src="city/$mod.js"; test="tools/$chk.mjs"
if ! node "$test" >/dev/null 2>&1; then echo "  BASELINE FAILS for $chk - skipping"; exit 0; fi
cp "$src" /tmp/ca.bak
# exported single-number constants only
names=$(grep -oE "^export const [A-Z][A-Z0-9_]*=[0-9.]+" "$src" | sed -E 's/export const ([A-Z0-9_]*)=.*/\1/')
for n in $names; do
  old=$(grep -oE "^export const $n=[0-9.]+" "$src" | sed -E "s/export const $n=//")
  new=$(node -e "const v=$old;console.log(v*3+0.7)")
  python3 - "$src" "$n" "$old" "$new" <<'PY'
import sys,re
p,n,old,new=sys.argv[1:5]
s=open(p).read()
s=s.replace("export const %s=%s"%(n,old),"export const %s=%s"%(n,new),1)
open(p,'w').write(s)
PY
  if node "$test" >/dev/null 2>&1; then echo "    UNPINNED  $n ($old -> $new)"; fi
  cp /tmp/ca.bak "$src"
done
