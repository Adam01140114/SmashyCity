// A DECK HAS TO MEET THE ROAD AT BOTH OF ITS ENDS.
//
// Robert, with a screenshot of his car stopped on the floor of a canyon beside a bridge pier:
// "this bridge is undrivable, the moment i tried to drive over it i fell throuhg it."
//
// He was right, and nothing in this folder could see it. What he had found was not a collision bug
// and not a missing deck - the deck was there, drawn, with its piers and its railings and its arch.
// It was simply not at the height of the road it joined. `city/canyon.js` laid every gorge crossing
// LEVEL, at `max(ground(ya),ground(yb)) + .15` - the higher of its two abutments - and a gorge runs
// east-west across country that is not level. On seed 413 at 3120,1371 the south rim stands at 24.55
// m and the north rim at 33.67, because the whole hillside there climbs at about a quarter; so the
// deck hung 9.27 m over the carriageway at its southern end, a bridge beginning in mid-air. That is
// also the "floating road" in the Canyon screenshot before it - the deck visibly at a different
// elevation from the road it joins. `city/pass.js` did the same thing with one hard-coded number for
// the whole suspension bridge over Copper Gorge: 0.89 m of step at its northern abutment.
//
// WHY A STEP IS A HOLE AND NOT A BUMP. `roads.js deckFloor()` is what puts a body on a deck, and it
// accepts a deck only within `step` - 0.7 m - of where the body already is. That is right: a car must
// not be able to drive up the side of an overpass. So the deck was simply not a floor the approaching
// car could reach. Measured by driving deckFloor() across all 110 of seed 413's canyon crossings in
// both directions: 74 were undrivable from at least one end, and the car ran off the rim at 41 mph,
// passed UNDER its own bridge and landed 22 m down on the gorge floor.
//
// WHAT THIS CHECKS, AND WHY IT IS NOT ABOUT CANYONS. Every drivable deck in a sweep of four seeds, at
// each end of its own axis: how far the deck's surface stands above or below the highest surface just
// beyond it - the next deck if there is one, otherwise the ground. That is the step a car has to climb
// to get on or off, and deckFloor's own tolerance is the only honest ceiling for it; it is READ OUT
// OF roads.js rather than typed again here, or this check would be asserting its own opinion. Nothing
// here knows what a canyon is: the expressway ramps and their merges, the Sound crossings, the
// Skyway, the piers and the Copper Gorge arch all go through the same measurement.
//
// AN END WITH A WALL ACROSS IT IS NOT A JOIN, and leaving those out is not a softer test. A parking
// garage's floors are decks you really do drive, but a floor's edge is a parapet - garage.js walls
// all four sides of every level. Asked with the game's own collision test (`world.inWay`, the one
// that settled "the car can go through rocks"), those ends answer "you cannot drive off here at
// all", and a surface you cannot reach cannot have an unclimbable step onto it. 3,316 garage ends
// are in that state. Take the walls away and they come straight back into this check.
//
// THE SWEEP IS COLLECTED FIRST AND MEASURED SECOND, in two passes, and that is not tidiness. Asking
// "what is beyond this end" out of a streamed window is asking it of a world that stops at the
// window's edge: a bridge deck 31 m up whose next piece is one chunk further on reads as a 31 m
// drop, because the next piece has not been built. The one-pass version reported 674 of those.
//
// MEASURED, before and after - the "before" run from a detached worktree of the untouched tree at
// 8dcf103, which is the shipped build and so the only mutation that really matters:
//
//   8dcf103 (shipped)   690 of 23,542 deck ends   roads.js 503, canyon.js 185, pass.js 2
//   this branch         503 of 23,542 deck ends   roads.js 503
//
// What the 503 are, and why the assertion is a ceiling rather than a zero, is written at the bottom
// of this file, next to the assertion itself.
//
// ONE MORE MUTATION, on a copy of this tree (AUDIT.md "mutate a copy, never the tree"), on a smaller
// sweep - seeds 413 and 4242 at 40 chunks, 2,836 ends - so that it could be run twice in the time:
//   control, as this file stands        45 ends over the step, all roads.js, 303 ends walled off
//   the walled-end rule removed         348 ends, of which garage.js 286 - the parapets coming back
//                                       as failures, which is exactly the false alarm it stops
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../city/world.js'
import {ground as groundAt} from '../city/terrain.js'
import {deckAt} from '../city/roads.js'
import {OPEN,spanAt} from '../city/layers.js'

const B=48
// HOW FAR OUT TO SWEEP EACH SEED, in chunks. The first version swept 26 chunks round the origin on
// four seeds, went green on the broken tree, and was worthless: a Canyon is desert country and seed
// 413's nearest one is 64 chunks out, so the fault this check was written for was not in the sample
// at all. The world is the sample now - 120 chunks each way is 11.5 km of it, every biome - on two
// seeds, because that sweep costs 70 seconds a seed and this has to be a check somebody will run.
// The other two are swept near the city, where the expressway decks, the garages, the Skyway and the
// Sound crossings are, so a fault that needs a particular seed's street layout still has a chance.
const SWEEP=[[413,120],[7,120],[4242,40],[2024,40]]
const SEEDS=SWEEP.map(s=>s[0])
// deckFloor()'s own tolerance, read from the file that owns it.
const STEP=(()=>{
 const src=readFileSync(new URL('../city/roads.js',import.meta.url),'utf8')
 const m=/export function deckFloor\(near,a,G,step=([\d.]+)\)/.exec(src)
 assert(m,'roads.js deckFloor() no longer declares its step tolerance where this check can read it, '
  +'so this check would be asserting a number of its own rather than the one the game uses')
 return +m[1]
})()
// How far past the end of a deck to stand to ask what it joins: off the deck, still on the road.
const BEYOND=1.4

const rows=[],walled=[],air=[],byType=new Map()
let ends=0
for(const [seed,R] of SWEEP){
 const w=new World(seed)
 // PASS ONE: every open deck in the swept square, and - for each of its two ends, while the chunks
 // round it are still loaded - whether something solid stands across the way off.
 //
 // THE TWO PASSES ARE NOT TIDINESS. Asking "what is beyond this end" out of the streamed window is
 // asking it of a world that stops at the window's edge: a bridgeRow deck 31 m up whose next piece
 // is one chunk further on reads as a 31 m drop, because the next piece has not been built. The
 // first version did that and reported 674 of them. Decks are collected first and the question is
 // asked of the whole collection afterwards, so the edge of the sweep is not a cliff.
 const decks=[],done=new Set()
 // windows of 13 x 13 chunks, stepped 13 - they tile the swept square with no gap and no rebuild
 for(let i=-R;i<=R;i+=13)for(let j=-R;j<=R;j+=13){
  w.key=null
  try{w.stream(i*B,j*B,6)}catch(e){continue}
  for(const b of w.chunks.values())for(const o of b.items){
   if(!OPEN(o)||done.has(o.id))continue
   done.add(o.id)
   const ax=o.ax==='x',half=(ax?o.w:o.l)/2
   const kind=o.garage?'garage':o.hill?'expressway':o.sky?'skyway':o.sound?'sea bridge':o.pass?'pass':'span'
   const sides=[]
   for(const s of [-1,1]){
    const ex=ax?o.x+s*half:o.x, ey=ax?o.y:o.y+s*half
    const edge=deckAt(o,ex,ey)
    // something solid standing ACROSS THE WAY OFF - anywhere between the deck's edge and the point
    // beyond it, at the height a car leaving the deck would be - is a parapet, not a way off.
    // world.inWay is the game's own test, the one that settled "the car can go through rocks".
    // Sampled along the stretch rather than at its far end: a garage's parapet is 40 cm thick and
    // sits ON the deck's edge, so a single probe 1.4 m out walks straight past it.
    let shut=false
    for(let d=.2;d<=BEYOND+.2&&!shut;d+=.3){
     const qx=ax?ex+s*d:ex, qy=ax?ey:ey+s*d, qg=groundAt(seed,qx,qy)
     shut=w.near(qx,qy,1).some(q=>q.block&&!q.gone&&q!==o
      &&Math.abs(qx-q.x)<=q.w/2+.6&&Math.abs(qy-q.y)<=q.l/2+.6
      &&w.inWay(q,edge-qg,qg,1.5))
    }
    sides.push({s,ex,ey,edge,shut,px:ax?ex+s*BEYOND:ex,py:ax?ey:ey+s*BEYOND})
   }
   decks.push({o,kind,sides})
  }
 }
 assert(done.size>300,'seed '+seed+' turned up only '+done.size+' open decks, so this proves little')
 console.log('  seed '+seed+': '+done.size+' open decks within '+R+' chunks')

 // PASS TWO: with every deck in hand, what is the highest surface just beyond each end?
 const cell=new Map(),key=(u,v)=>u*1000003+v
 for(const {o} of decks)for(let u=Math.floor((o.x-o.w/2-4)/24);u<=Math.floor((o.x+o.w/2+4)/24);u++)
  for(let v=Math.floor((o.y-o.l/2-4)/24);v<=Math.floor((o.y+o.l/2+4)/24);v++){
   const k=key(u,v);if(!cell.has(k))cell.set(k,[]);cell.get(k).push(o)}
 for(const {o,kind,sides} of decks){
  for(const sd of sides){
  const G=groundAt(seed,sd.px,sd.py)
  let beyond=G
  for(const q of cell.get(key(Math.floor(sd.px/24),Math.floor(sd.py/24)))||[]){
   if(q===o)continue
   const z=spanAt(q,sd.px,sd.py)
   if(z!=null&&z>beyond)beyond=z
  }
  const step=sd.edge-beyond
  ends++
  const e=byType.get(kind)||{n:0,bad:0,walled:0,air:0,worst:0};e.n++;byType.set(kind,e)
  // ONE-SIDED, AND THAT IS NOT A SOFTER TEST. A deck whose end sits BELOW the ground there is the
  // land cutting up through it - city/layers.js says so in as many words, measures it at 78 of
  // 45,050 samples on seed 413 and gives the worst as -1.29 m, and tools/layers.mjs is what watches
  // it. It is an embankment terrain.js never built, and it is not a hole: deckFloor() takes a deck
  // up to three metres UNDER a body without complaint, so the car simply stays on the ground. The
  // step that swallows a car is the one it cannot climb.
  if(step<=STEP)continue
  if(sd.shut){e.walled++;walled.push({seed,id:o.id,kind,x:Math.round(sd.px),y:Math.round(sd.py),step:+step.toFixed(2)});continue}
  const row={seed,id:o.id,kind,owner:/\/gr\d/.test(o.id)?'garage.js':/\/g\d/.test(o.id)?'canyon.js':/\/p\d/.test(o.id)?'pass.js':/\/r\d/.test(o.id)?'roads.js':/\/m\d/.test(o.id)?'mountain.js':'?',
   x:Math.round(sd.px),y:Math.round(sd.py),step:+step.toFixed(2)}
  e.bad++;if(step>e.worst)e.worst=step
  rows.push(row)
  }
 }
}

const worst=rows.slice().sort((a,b)=>b.step-a.step).slice(0,8)
const byOwner=new Map()
for(const r of rows)byOwner.set(r.owner,(byOwner.get(r.owner)||0)+1)
console.log('abutment: '+ends+' deck ends over '+SEEDS.length+' seeds')
for(const [t,e] of [...byType].sort((a,b)=>b[1].n-a[1].n))
 console.log('  '+t.padEnd(11)+String(e.n).padStart(6)+' ends, '+String(e.bad).padStart(4)
  +' with a step a car cannot climb'+(e.bad?', worst '+e.worst.toFixed(2)+' m':'')
  +(e.walled?'  ('+e.walled+' behind a parapet, not a way off)':''))
console.log('  by the file that built the deck: '+[...byOwner].sort((a,b)=>b[1]-a[1])
 .map(([o,n])=>o+' '+n).join(', '))
for(const r of worst)
 console.log('  seed '+r.seed+' '+r.owner+' '+r.id+' at '+r.x+','+r.y+': the deck ends '
  +r.step.toFixed(2)+' m above the surface it joins')

// WHY THIS IS A CEILING AND NOT A ZERO, which is the most important paragraph in this file.
//
// Fixing the canyon crossings took this from 690 to 503. The 503 that are left are all one other
// fault, and it is REAL and it is NOT FIXED here:
//
//   An expressway run declares where it starts and stops - `roads.js expressway()` walks out j0..j1,
//   `expresswayEW()` walks out i0..i1 - and then every chunk in between is supposed to build its
//   piece of deck in `roadsIn()`. Chunks that a hand-authored region builds never call roadsIn() at
//   all. So a run crosses Kestrel Canyon or Fernwood and the deck simply stops at the boundary,
//   eleven to thirty-one metres in the air, with the painted road carrying on underneath it. Seed
//   413's `6,67/r0` runs out over Kestrel Canyon at 22.97 m; seed 2024's `22,-7/r0` is the on-ramp
//   of a north-south run whose next chunk is Fernwood, and it ends 11.20 m up.
//
//   GEOMETRICALLY THAT IS THE SAME FAULT AS THE CANYON BRIDGE and this check cannot tell them apart,
//   because there is nothing to tell apart: a deck ends, the road goes on at ground level, and the
//   step between them is more than a car can climb. `world.surface()` says 'road' at both. Trying to
//   separate them by size, by whether the deck touches grade at its other end, or by what is painted
//   underneath was tried and each one excused a real canyon abutment somewhere. So the honest check
//   is a count that may fall and must not rise, with the number and the reason written down.
//
//   It is not fixed here because the fix is a decision rather than a line: either a hand-authored
//   region carries the expressway through it, or the run has to stop at the region's edge and ramp
//   down. That is a question for whoever owns roads.js and the regions, not for a check.
const CEILING=503
assert(rows.length<=CEILING,rows.length+' of '+ends+' deck ends stand more than '+STEP
 +' m off the surface they join, against a ceiling of '+CEILING+'. More than deckFloor() will climb '
 +'means a car driving at one of those never gets onto the deck at all; it carries straight on and '
 +'falls past it. Read the note above this assertion before changing the number: it may fall, and it '
 +'must not rise.'+(worst[0]?' Worst: seed '+worst[0].seed+' '+worst[0].owner+' at '+worst[0].x+','
 +worst[0].y+', '+worst[0].step.toFixed(2)+' m.':''))

console.log('abutment: '+rows.length+' deck ends out of '+ends+' stand more than '+STEP+' m off what '
 +'they join, against a ceiling of '+CEILING+' - every one of them an expressway run that stops at '
 +'the edge of a hand-authored region (see the note in this file). '+walled.length+' more ends are '
 +'walled off and are not a way on or off at all.')
