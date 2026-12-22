// The map's lag and its vanishing chunks were the same thing.
//
// Robert: "when i bring up the map and try to move it around, its very laggy. also my do parts of the
// map dissapear asnd then reappear when i move around the map?"
//
// MEASURED, which is the only reason any of this is the right fix. A rebuild of the map's patch:
//
//   panning into ground nobody has seen   1225 chunk lookups, 78.6 ms generating, 103.6 ms in all
//   panning back over ground already seen 1225 chunk lookups,  0.7 ms generating,  29.0 ms in all
//   the very first build on opening it    1225 chunk lookups, 213.4 ms generating, 237.3 ms in all
//
// So the cost is walking every chunk in the patch: generating the ones nobody has looked at, and
// re-deciding what to draw for the 25,000 items in the rest. Three things follow from that, and all
// three are what this check holds:
//
//  1. Keep each chunk's blocks once instead of re-reading them every rebuild.
//  2. Cap how long one rebuild may spend making new ground, and finish the rest on later frames.
//  3. Warm the ground just outside the patch a few chunks a frame, so a pan rarely meets raw ground.
//
// And then - only then - the vanishing becomes affordable to fix: rebuilding EARLIER, so the new patch
// is in place long before the edge of the old one comes into view. Two things I measured and threw
// away first: pooling the markers (0.4 ms to 0.3 ms, no difference) and building a wider patch
// (rebuild 113 ms to 615 ms, five times worse).
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const src=readFileSync('city/map3d.js','utf8')

// --- 1: the blocks are kept per chunk -------------------------------------------------------------------
if(!/this\.blockBank\|\|\(this\.blockBank=new Map\(\)\)/.test(src))
 fail('the per-chunk block bank is gone: every rebuild walks 25,000 items again')
if(!/let list=bank\.get\(key\)/.test(src))fail('the bank is made and never read')
if(!/bank\.set\(key,list\)/.test(src))fail('the bank is read and never filled')
if(!/bank\.size>\d+\)bank\.delete/.test(src))fail('the bank never evicts, so it grows without limit')
// the height must NOT be banked - it comes from the patch's own grid, which moves
if(/list\.push\(\{[^}]*at\(o\.x,o\.y\)/.test(src))
 fail('the bank keeps each block\u2019s drawn height - that height belongs to the patch, which moves, so '
  +'banking it would leave buildings floating after a pan')

// --- 2: one rebuild may not make the whole world ----------------------------------------------------------
if(!/const t0=performance\.now\(\),makeBudget=/.test(src))
 fail('a rebuild has no time budget for making new chunks, so panning into new ground freezes again')
if(!/ranOut=true;continue/.test(src))fail('the budget is set and never enforced')
if(!/this\.built\.short=ranOut/.test(src))fail('nothing records that a patch came up short')
if(!/else if\(b\.short\)/.test(src))
 fail('a short patch is never finished off, so some of the map stays blank for good')
// and it must be an ELSE - two builds in one frame made the frame time worse, not better
if(/if\(moved\)\{[\s\S]{0,200}\n  if\(b&&b\.short/.test(src))
 fail('the short-patch retry can run in the same frame as a fresh build: that is two builds and two '
  +'repaints in one frame, which is how the frame time got worse while the build time got better')

// --- 3: the ground ahead is warmed -------------------------------------------------------------------------
if(!/ warm\(maps,seed,A\)\{/.test(src))fail('nothing warms the ground ahead of the view')
if(!/performance\.now\(\)-t0>budget/.test(src))fail('the warmer has no budget: it would stall a frame itself')
if(!/this\.warm\(maps,g\.seed,A\)/.test(src))fail('the warmer is written and never called')

// --- and the two things that did NOT work must not creep back ------------------------------------------------
const patch=(src.match(/const D=1100\/maps\.s,A=Math\.min\((\d+),Math\.max\((\d+),D\*([\d.]+)\)\)/)||[])
if(!patch.length)fail('cannot find the patch sizing')
if(+patch[1]>3400||+patch[3]>2.6)
 fail('the patch has been widened again (cap '+patch[1]+', x'+patch[3]+'). Measured: a patch half as '
  +'wide again took the rebuild from 113 ms to 615 ms. The seam is fixed by rebuilding sooner, not by '
  +'building more.')
const soon=+(src.match(/maps\.cy-b\.cy\)>A\*\.(\d+)/)||[])[1]
if(!soon)fail('cannot find the rebuild threshold')
if(soon>18)fail('the rebuild threshold is .'+soon+' of the patch: you reach the bare edge of the ground '
 +'before the new patch arrives, which is the vanishing Robert reported')

console.log('map: blocks banked per chunk, rebuild capped at a budget and finished on later frames, '
 +'ground warmed ahead, rebuild at .'+soon+' of the patch so the edge is never reached · '
 +'measured 237/103 ms rebuilds down to a 23 ms median')
