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
// MEASURED, each "before" run from a detached worktree of the untouched tree at the commit named,
// which is the shipped build and so the only mutation that really matters:
//
//   8dcf103 (shipped)   690 of 23,542 deck ends   roads.js 503, canyon.js 185, pass.js 2
//   the canyon fix      503 of 23,542 deck ends   roads.js 503
//   b9b28e2, this file  495 of 24,710 deck ends   roads.js 495   <- the rim fix below: 1,168 MORE
//                                                                   ends measured, 8 fewer faults
//   this branch           0 of 24,700 deck ends   nothing
//
// Zero, and the ceiling is zero. What the 495 were is written at the bottom of this file, next to
// the assertion, because the sentence that used to stand there was wrong and that matters more than
// the number.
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
 // windows of 13 x 13 chunks, stepped 13 - they tile the swept square with no gap and no rebuild.
 // ONE WINDOW WIDER THAN THE SQUARE THIS MEASURES, which is the rest of the two-pass fix below and
 // not generosity. Collecting and measuring the same square makes the OUTER RIM of the sweep a cliff
 // for exactly the reason the one-pass version made every window edge one: the deck in the last
 // chunk HAS a neighbour, but the neighbour was never collected, so it reads as a drop to the
 // ground. Measured: the rim accounted for 5 of 56 over-step ends on a two-seed 40-chunk sweep, all
 // of them mid-ocean bridgeRow decks 15 m up with an identical deck carrying on past them. On the
 // four-seed sweep it supplied five of the worst eight - 31.17, 15.54 and three at 15.50 m, all of
 // them bridgeRow, all of them gone the moment their neighbour was collected. Decks in the margin are collected and
 // answer "what is beyond this end", but their own ends are not measured.
 for(let i=-R-13;i<=R+13;i+=13)for(let j=-R-13;j<=R+13;j+=13){
  w.key=null
  try{w.stream(i*B,j*B,6)}catch(e){continue}
  for(const b of w.chunks.values())for(const o of b.items){
   if(!OPEN(o)||done.has(o.id))continue
   done.add(o.id)
   const ax=o.ax==='x',half=(ax?o.w:o.l)/2
   // inside the square this measures, or one of the margin decks that is here only to be a neighbour.
   // R+6 and not R: the windows have always reached six chunks past their own centre, so the ends in
   // that outer ring are ends the shipped check measured. Narrowing the measurement to +-R instead
   // would have dropped 1,208 of the 23,542 ends - a quieter check rather than an honest one, and
   // four real over-step ends on a two-seed trial were in exactly that ring. The margin is collected
   // beyond THIS line, so every end measured here has its neighbour in hand.
   const inside=Math.abs(Math.floor(o.x/B))<=R+6&&Math.abs(Math.floor(o.y/B))<=R+6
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
   decks.push({o,kind,sides,inside})
  }
 }
 assert(done.size>300,'seed '+seed+' turned up only '+done.size+' open decks, so this proves little')
 console.log('  seed '+seed+': '+done.size+' open decks collected out to '+(R+13)+' chunks, '
  +decks.filter(d=>d.inside).length+' of them inside the '+(R+6)+'-chunk square this measures')

 // PASS TWO: with every deck in hand, what is the highest surface just beyond each end?
 const cell=new Map(),key=(u,v)=>u*1000003+v
 for(const {o} of decks)for(let u=Math.floor((o.x-o.w/2-4)/24);u<=Math.floor((o.x+o.w/2+4)/24);u++)
  for(let v=Math.floor((o.y-o.l/2-4)/24);v<=Math.floor((o.y+o.l/2+4)/24);v++){
   const k=key(u,v);if(!cell.has(k))cell.set(k,[]);cell.get(k).push(o)}
 for(const {o,kind,sides,inside} of decks){
  if(!inside)continue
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

// WHAT THE 495 WERE, AND WHY THE SENTENCE THAT USED TO BE HERE WAS WRONG.
//
// This note used to say that every one of them was "an expressway run that stops at the edge of a
// hand-authored region". That was true of five of them. Classified - each end labelled by what lies
// in the chunk beyond it and by the width of the deck that ends - the 460 this check then counted on
// the shipped tree at its narrower scope came out:
//
//   455  the NOSE OF A MERGE LANE. A merge lane, an on/off ramp's merge or an interchange
//        connector runs beside the mainline at the mainline's height and stops where its taper has
//        closed it - but the pavement ran six to ten metres past that point and ended square, nine
//        to seventeen metres up. NOT a hole a car fell through: driven in the shipped build with
//        tools/deckdrive.mjs, up the inner line and the outer line, at 28 mph and at 70 mph, the car
//        is stopped dead by the taper's first railing ten metres short of the end every time. It was
//        pavement nobody can reach, and this check could not tell, because its `shut` probe samples
//        0.2 to 1.6 m BEYOND an end - where a garage parapet sits - and a taper is a diagonal fence
//        well back up the lane. Widening that probe to look back along the deck would have excused a
//        real canyon abutment with a pier standing on it, so the geometry was closed instead: a
//        guardrail across the nose, which a motorway gore has anyway, and the probe now finds it
//        exactly as it finds a parapet. (city/roads.js, next to the taper.)
//
//     5  THE REAL ONES, and the fault this file was written about. An expressway run declares where
//        it starts and stops - `expressway()` walks out j0..j1, `expresswayEW()` walks out i0..i1,
//        `bridgeRow()` names two shores - and every chunk between is supposed to build its piece of
//        deck in roadsIn(). Chunks a hand-authored region builds never call roadsIn() at all, so the
//        deck stopped dead at the boundary with the painted road carrying on underneath. Seed 413's
//        `6,67/r0` ran out over Kestrel Canyon at 22.97 m; seed 2024's `22,-7/r0` ended 11.20 m up
//        with Fernwood next; seed 4242's row-27 ocean crossing began 15.41 m over the water at the
//        edge of Heron Summit. Driven, before and after: the shipped build puts the car 22.9 m into
//        the air off the Kestrel deck and 11.35 m off the Fernwood ramp. The run stops at the edge of
//        its own territory now and the existing ramp brings it to grade there - measured at Cedar
//        Pass, deck 19.20 m with the ground at 14.04 before, 14.16 with the ground at 14.12 after.
//
// THE OTHER THING THAT WAS WRONG WAS IN THIS FILE: the sweep's own outer rim invented faults that
// were not there - see the note on the window loop, where the controlled measurement of it is. On
// the four-seed sweep it took out five of the worst eight, every one of them a mid-ocean bridgeRow
// deck with an identical deck carrying on past it. A check that invents faults at its own edge
// spends the next agent's session on them.
const CEILING=0
assert(rows.length<=CEILING,rows.length+' of '+ends+' deck ends stand more than '+STEP
 +' m off the surface they join, against a ceiling of '+CEILING+'. More than deckFloor() will climb '
 +'means a car driving at one of those never gets onto the deck at all; it carries straight on and '
 +'falls past it. Read the note above this assertion before changing the number: it may fall, and it '
 +'must not rise.'+(worst[0]?' Worst: seed '+worst[0].seed+' '+worst[0].owner+' at '+worst[0].x+','
 +worst[0].y+', '+worst[0].step.toFixed(2)+' m.':''))

console.log('abutment: '+rows.length+' deck ends out of '+ends+' stand more than '+STEP+' m off what '
 +'they join, against a ceiling of '+CEILING+'. '+walled.length+' more ends are walled off and are '
 +'not a way on or off at all.')
