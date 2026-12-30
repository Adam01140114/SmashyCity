#!/usr/bin/env node
// TOOL
// THE CANONICAL SWEEP, IN ONE PLACE, BECAUSE FIVE CHECKS HAVE NOW ENCODED ANOTHER FILE'S INTERNALS.
//
// tools/connected.mjs and tools/modelsplit.mjs walk the world looking for one example of every
// model type. Any type they find no example of they SKIP - so a type outside their sweep is a type
// they pass on by never seeing it. The ten river models landed in columns the old even/even sweep
// stepped straight over: cascadeStep is placed 21 times in seed 413 and appeared in none of the
// sampled chunks. Both checks were green on it.
//
// tools/rivermodels.mjs caught that, and it is the only check in the repository that asks whether
// its own types are reachable BY THE SHARED INSTRUMENTS. But it asked by writing `i%2===0&&j%2===0`
// - a hand-copied MIRROR of the other files' loop. So widening the real sweep left the mirror
// stale, and the check went on reporting a gap that had just been closed.
//
// That is the same disease as the four checks pinned to exact source text this week (the gummies
// branch, the caravan branch, the verge counter, the reachability guards): a check that restates
// what another file does, instead of asking that file. The cure is a single definition both sides
// import. If you change the sweep, change it HERE, and every check that samples the world moves
// with it.
export const SWEEP={seed:413,lo:-56,hi:56,step:1}

// Is this chunk one the shared instruments actually look at? Ask this; never restate it.
export const inSweep=(seed,i,j)=>seed===SWEEP.seed
 &&i>=SWEEP.lo&&i<=SWEEP.hi&&j>=SWEEP.lo&&j<=SWEEP.hi
 &&(i-SWEEP.lo)%SWEEP.step===0&&(j-SWEEP.lo)%SWEEP.step===0

if(process.argv[1]&&process.argv[1].endsWith('sweep.mjs')){
 const n=Math.floor((SWEEP.hi-SWEEP.lo)/SWEEP.step+1)
 console.log('sweep: seed '+SWEEP.seed+', i,j '+SWEEP.lo+'..'+SWEEP.hi+' step '+SWEEP.step
  +' = '+n+'x'+n+' = '+(n*n)+' chunks')
}
