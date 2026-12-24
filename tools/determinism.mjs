// DOES THE LAND GIVE THE SAME ANSWER THE SECOND TIME YOU ASK?
//
// Every height function in this project is meant to be a pure function of (seed, x, y). Chunks are
// generated in whatever order the player drives, the map is drawn from one set of calls and the
// collision grid baked from another, and nothing anywhere re-checks them against each other. The
// whole world rests on those functions answering the same thing every time.
//
// One of them stopped, and it took a map check noticing a single wrong tile to find it:
//
//   height(1,432,1152)  ->  0.3670702213422127     (the FIRST call in the process)
//   height(1,432,1152)  ->  0.4801439890286938     (and every call after it)
//
// The cause was a one-entry handover slot. `height()` needs the pre-earthwork natural ground, which
// `under()` leaves in a single slot in hydrology. It was written AS AN ARGUMENT:
//
//   corridor(seed, x, y, e, k, natural(seed, x, y, <value>))
//
// and `corridor()` reads the natural ground back at the 5x5 lattice nodes around the point. Each of
// those probes calls `under()`, and each of those writes ITS point into the same slot. With a cold
// node cache the probes really ran, so this point's value was gone by the time `height()` read it
// back, and the shore protection it feeds never happened. With a warm cache the probes were lookups
// and it did. The slot's comment had anticipated the railway's probes and the airfield's - but not
// one happening INSIDE the call it was handing the value to.
//
// 74 of 31,680 map vertices were wrong, worst 0.646 m, every one of them near still water. The count
// understates it: the cold answer is the one a chunk BAKES INTO ITS GRID the first time it is
// generated, so the ground the car drove on and the map drawn over it came from different answers.
//
// The fix was one line of ordering. This check is here so the class of bug cannot come back quietly,
// because the fix is the kind a later refactor undoes without noticing: moving a call back inside an
// argument list looks like tidying.
//
// THE POINT A FRESH PROCESS MAKES. Each point below is asked twice in a row, and the first ask is
// genuinely cold because no earlier point has touched that part of the lattice. That is the only
// state in which this bug is visible: run the suite twice in one process and everything is warm and
// everything agrees. A determinism check that does not control for cache warmth proves nothing.
import assert from 'node:assert/strict'
import {height,ground,under} from '../city/terrain.js'
import {World,B} from '../city/world.js'

const SEEDS=[1,7,413,4242,31337,99]
const bad=[]
let n=0

// 1 - the raw height field, cold call against warm call at the same point.
for(const seed of SEEDS){
 for(let k=0;k<400;k++){
  // Spread the points far apart so each one lands on a lattice cell nothing has warmed. Walking a
  // line would warm the next point's neighbours and hide the bug after the first few.
  const x=((k*977)%4096)-2048, y=((k*1511)%4096)-2048
  const a=height(seed,x,y), b=height(seed,x,y)
  n++
  if(a!==b)bad.push(['height',seed,x,y,a,b])
 }
}

// 2 - the finished ground, which is what the car actually stands on. Same question, one layer up:
// under() and the earthwork chain sit between height() and this, and any of them could hold state.
for(const seed of SEEDS){
 for(let k=0;k<200;k++){
  const x=((k*1327)%3072)-1536, y=((k*2089)%3072)-1536
  const a=ground(seed,x,y), b=ground(seed,x,y)
  n++
  if(a!==b)bad.push(['ground',seed,x,y,a,b])
 }
}

// 3 - the same point reached two different ways, which is the failure the player would have felt:
// a chunk's baked grid against a direct reading of the ground at the same place. These are the two
// answers that disagreed - the collision surface and the drawn surface - so comparing them is the
// closest this check gets to the actual symptom.
for(const seed of [1,413,4242]){
 const w=new World(seed)
 for(let ci=-6;ci<=6;ci+=3)for(let cj=-6;cj<=6;cj+=3){
  w.stream(ci*B+24,cj*B+24,1)
  const blk=w.chunks.get(ci+','+cj)
  if(!blk)continue
  const x=ci*B+24, y=cj*B+24
  const direct=ground(seed,x,y)
  const base=w.base({x,y,l:0,w:0})
  n++
  if(Math.abs(direct-base)>1e-4)bad.push(['grid vs ground',seed,x,y,direct,base])
 }
}

// A cold-cache bug is invisible once anything has warmed the lattice, so a check that silently
// sampled nothing would pass for the wrong reason - the failure mode this repository has met more
// often than any other.
assert(n>3000,'only asked '+n+' questions - that says nothing about determinism')

assert(!bad.length,bad.length+' of '+n+' answers changed between two identical asks. The land is not '
 +'a function of its arguments, which means the ground the car stands on and the ground the map draws '
 +'can differ at the same point:\n  '+bad.slice(0,8).map(r=>
  r[0]+' seed '+r[1]+' at '+r[2]+','+r[3]+': '+r[4]+' then '+r[5]).join('\n  '))

console.log('determinism: '+n+' points asked twice - the land answered the same every time')
