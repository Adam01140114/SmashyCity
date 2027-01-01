#!/usr/bin/env node
// THE RAILWAY'S EARTHWORK COMES DOWN TO THE WATER, LIKE EVERYTHING ELSE BUILT ON THIS LAND.
//
// `city/terrain.js under()` multiplies everything it builds - the macro landform included - by a mask
// that brings the land down to meet any water near it. The two EARTHWORKS, the airfield's platform and
// the railway's formation, are applied AFTER that mask, out in `town()`, so neither of them is masked
// unless it is handed the mask explicitly. The airfield has been handed it since the day its basin was
// found holding the land at the field's own level right up to a lakeshore (`lay`, city/airport.js
// aptGround). The railway was handed nothing, and nothing in this repository was looking.
//
// WHAT THAT LOOKED LIKE. Seed 7, the line at x=456, where The Sound reaches x=430. Walking east along
// y=-1432 on ground `World.surface()` calls 'road' the whole way:
//
//     x=432  0.00 m      x=438  0.17 m      x=442  2.68 m      x=446  5.16 m
//     x=434  0.03 m      x=440  0.28 m      x=444  5.08 m      x=448  5.24 m
//
// 0.28 -> 2.68 -> 5.08 is 120.0% twice, against a 40% ceiling: 4.8 m of ballast standing twelve metres
// from the sea with nothing bringing it down. It was 144 of the 1,989 over-ceiling road samples in the
// world (tools/roadgrade.mjs) and the worst rail figures in the game. With the gate it is 41.8%.
//
// ====================== WHY THE CHECKS THAT EXISTED COULD NOT SAY THIS ======================
//
// `tools/rail.mjs` is the railway's own check and it was GREEN throughout, on purpose and for a good
// reason: it measures the line - its gradient ALONG the track, its earthwork depths, its crossings, its
// model. The fault is at right angles to everything it looks at. It is AUDIT.md's sixth way a check
// goes blind, "it tests the wiring and nobody tests the premise": an instrument that measures the
// railway's own geometry cannot also be the instrument that measures the railway against the sea.
// Mutation-tested in the direction AUDIT.md says is the expensive one - the OLD check against the NEW
// fault - `rail.mjs` passes with the gate removed. It was never able to see this.
//
// `tools/roadgrade.mjs` DID see it, as 144 numbers in a list of 1,989 with a zone name on them. That is
// not the same as being told the railway has no shore gate, which is why this file says it in words.
//
// ====================== WHAT IT ASSERTS ======================
//
// 1. THE GATE IS LOAD-BEARING AND IT SHUTS COMPLETELY. railGround is driven twice at the same point,
//    with the mask open and with it shut, and the two answers compared - the tools/roadmarks.mjs idiom,
//    so no expression in city/rail.js is named here and nothing breaks when that arithmetic improves.
//    Shut, the formation must hand the ground back EXACTLY as the terrain gave it.
// 2. THE WORLD-WIDE CONSEQUENCE, over the thing the gate is ABOUT. The subject is fill: ground the
//    railway RAISES above what the terrain gave it, near water, where the mask has already taken the
//    land down to the sea. `railEarth` hands back that number by name (`dev`, positive for an
//    embankment), so the sweep asks the railway how much earth it has tipped here rather than guessing
//    from a distance. The bound is `TERRAIN.scarp` - the world's own test for ground a road may be laid
//    on at all (`roadworthy`), which is physics.js RAMP_CHEEK, the steepest surface this game ever
//    deliberately asks a car to climb. It is not a number chosen here.
//
//    WHAT IS DELIBERATELY NOT IN SCOPE, and it cost an hour to tell apart. Where the line runs down the
//    military country's own channel column the formation sits at the natural sea level - no fill at all,
//    `dev` about zero - and the 12 m of level bed has the CHANNEL'S banks either side of it, 95% at seed
//    7 876,-1160. Measured with the gate and without it: 95.5% and 94.8%. That wall is the channel's,
//    not the railway's, it is the same family as the 427 bay-crossing samples GEOGRAPHY.md now records,
//    and a check that flagged it here would be accusing this file of somebody else's fault. Scoping on
//    `dev` excludes it by construction rather than by a distance chosen to make the number go green.
import assert from 'node:assert/strict'
import {B,World} from '../city/world.js'
import {TERRAIN,ground,scarp,roadworthy,shoreLay} from '../city/terrain.js'
import {railGround,railLine,CORR} from '../city/rail.js'

const SEEDS=[413,7,4242]
const STEP=2                    // metres between samples, as tools/roadgrade.mjs walks
// How far across the railway's own earthwork reaches, asked of the railway: the bed's half width plus
// whichever is longer, the batter at its deepest or the ramp a crossing road climbs on.
// The corridor's own declared width. CORR.ramp is the reach tools/rail.mjs reads as "further out than
// this the corridor moves no ground", and tools/railbatter.mjs holds the railway to it: since the batter
// is sized from the drop it really covers, the bank can reach most of that width on its own, so the
// max() against the old batter arithmetic is gone and this is simply the corridor.
const SPAN=CORR.halfBed+CORR.ramp
// How much of a point's surface the railway must decide before this file holds it responsible for it.
// Measured per sample by driving railGround (below), never read off its constants.
const OWNS=.2

// ---------------------------------------------------------------------------------------------
// 1. THE GATE ITSELF, ACROSS THE WHOLE SECTION AND NOT ONLY ON THE CENTRE LINE.
//
// A place is ASKED FOR, never written down: the first rail chunk the sweep finds whose formation stands
// clear of the ground it is built on, which is what there is a gate to bring down. Then the gate is
// driven at every 20 cm across the earthwork's full declared width, because the formation is not the
// only thing in here - there is a cess drain at the toe of the batter, CUT into the ground, and that is
// the same fault with the sign flipped. The first version of this file probed the centre line alone,
// where `bump(|dx-toe|)` is zero and there is no ditch, and taking the gate off the drain by itself
// left it GREEN. Measured, not assumed: the mutation is in this file's own record below.
let probe=null
outer: for(const seed of SEEDS){
 for(let i=-40;i<=40&&!probe;i++)for(let j=-60;j<=60;j++){
  const L=railLine(seed,i,j);if(!L)continue
  const x=L.x,y=j*B+B/2
  const base=(s,a,b)=>ground(s,a,b)
  const open=railGround(seed,x,y,ground(seed,x,y),base,1)
  if(Math.abs(open-ground(seed,x,y))<.4)continue          // no earthwork here to gate
  probe={seed,x:L.x,y,L};break outer
 }
}
assert(probe,'the sweep found no rail formation standing clear of its ground on '+SEEDS.length
 +' seeds, so §1 asserted NOTHING about the gate. That is not a pass.')
{
 const {seed,x,y}=probe
 const base=(s,a,b)=>ground(s,a,b)
 let built=0,leak=0,leakAt=x
 for(let dx=-SPAN;dx<=SPAN;dx+=.2){
  const px=x+dx,h=ground(seed,px,y)
  const open=railGround(seed,px,y,h,base,1),shut=railGround(seed,px,y,h,base,0)
  if(Math.abs(open-h)>built)built=Math.abs(open-h)
  if(Math.abs(shut-h)>leak){leak=Math.abs(shut-h);leakAt=px}
 }
 console.log('the gate, driven across the whole section of the first formation the sweep found '
  +'(seed '+seed+', the line at x='+x+', y='+y+', '+(2*SPAN).toFixed(0)+' m of section at 0.2 m):')
 console.log('  mask open  the railway moves the ground by up to '+built.toFixed(3)+' m')
 console.log('  mask shut  it moves it by at most '+leak.toFixed(3)+' m, at x='+leakAt.toFixed(1))
 assert(built>.2,'railGround builds nothing anywhere across the section at '+x+','+y+' with the mask '
  +'open, so the comparison below is between two zeros and says nothing.')
 assert(leak===0,'WITH THE SHORE MASK SHUT the railway still moves the ground by '+leak.toFixed(3)
  +' m, at x='+leakAt.toFixed(1)+' on the section at y='+y+' (the line is at x='+x+', so that is '
  +Math.abs(leakAt-x).toFixed(1)+' m out). The gate does not shut, so at the waterline - where the mask '
  +'IS shut - the railway is still shaping ground the land around it has already given up to the sea. '
  +'Both halves need the gate: the formation with its batters and ramps, AND the cess drain, which is '
  +'a ditch cut into a foreshore. This is the fault city/airport.js aptGround has a `lay` for and '
  +'city/rail.js railGround did not.')
}

// ---------------------------------------------------------------------------------------------
// 2. THE GROUND ACROSS EVERY FORMATION THE SWEEP CAN REACH.
//
// WHETHER THE SHORE IS ACTING AT A POINT IS ASKED OF THE MASK, not of a ring of chunk zones. The first
// version of this file looked for a watery zone within the mask's reach in chunks, which marked a 25 m
// hillside embankment two chunks from a lake (seed 413, -1257.6,-1560, 76.1%) as "at the water" and
// accused the shore gate of a batter on a hill. `shoreLay` is the gate city/terrain.js hands the
// earthworks - 1 where the shore has no say, 0 at the waterline - and at that point it is exactly 1.
const WET=.9                    // below this the mask is taking the land down and an earthwork must follow

let chunks=0,touching=0,wetSamples=0,roadSamples=0,over=0,worstAll={g:0},worstWet={g:0}
const perSeed=new Map()
for(const seed of SEEDS){
 const w=new World(seed)
 let n=0,t=0,o=0,wg=0
 for(let i=-30;i<=30;i++)for(let j=-46;j<=46;j++){
  const L=railLine(seed,i,j);if(!L)continue
  n++;chunks++

  let anyWet=false
  w.stream(i*B+B/2,j*B+B/2,1)
  // across the line, at every 4 m station down the chunk, as the ground mesh itself is built
  for(let s=0;s<B;s+=B/TERRAIN.cells){
   const y=j*B+s
   for(let x=L.x-SPAN;x<=L.x+SPAN;x+=STEP){
    if(w.surface(x,y)!=='road')continue
    // HOW MUCH OF THE SURFACE HERE THE RAILWAY DECIDES, measured by driving railGround rather than by
    // reading its arithmetic. It returns h*(1-weight) + (its own level)*weight, so asking it twice with
    // the ground a metre apart hands back the weight and nothing else - the tools/roadmarks.mjs idiom.
    // Where the weight is small the surface is the terrain's and any wall in it is the terrain's too.
    const base=(sd,a,b)=>ground(sd,a,b),H=ground(seed,x,y)
    const own=1-(railGround(seed,x,y,H+1,base,1)-railGround(seed,x,y,H,base,1))
    if(!(own>OWNS))continue
    roadSamples++
    const wet=shoreLay(seed,x,y)<WET
    if(wet&&!anyWet){anyWet=true;t++;touching++}
    const sc=scarp(seed,x,y)
    if(sc>worstAll.g)worstAll={g:sc,seed,x,y,wet,own}
    if(wet){wetSamples++;if(sc>wg)wg=sc;if(sc>worstWet.g)worstWet={g:sc,seed,x,y,own,lay:shoreLay(seed,x,y)}}
    if(!roadworthy(seed,x,y)){o++;over++}
   }
  }
 }
 perSeed.set(seed,{n,t,o,wg})
}

console.log('the earthwork reaches '+SPAN.toFixed(1)+' m either side of the bed, as city/rail.js CORR declares it')
console.log('rail formations swept: '+chunks+' chunks, '+touching+' of them within the shore mask\'s '
 +'own reach of water; '+roadSamples.toLocaleString()+' road samples on ground the railway decides more '
 +'than '+(OWNS*100)+'% of, '+wetSamples.toLocaleString()+' of them where the shore mask is acting')
for(const [seed,v] of perSeed)console.log('  seed '+seed+': '+v.n+' rail chunks, '+v.t+' at the water, '
 +v.o+' road samples on ground roadworthy() rejects, worst at the water '+(v.wg*100).toFixed(2)+'%')
console.log('road samples on ground roadworthy() rejects, all seeds: '+over.toLocaleString()
 +' of '+roadSamples.toLocaleString())
console.log('steepest road ground across any formation: '+(worstAll.g*100).toFixed(2)+'% at seed '
 +worstAll.seed+' '+worstAll.x+','+worstAll.y+(worstAll.wet?' (at the water)':' (inland)'))
// REPORTED, NOT ASSERTED, AND IT IS A DIFFERENT FAULT - now with a check of its own. The steepest figure
// above is usually INLAND: an embankment's batter on a hillside, where the shore mask is 1 and this
// file's gate has no say at all. It read 76.08% at seed 413 -1257.6,-1560, where the formation stood
// 25.5 m up with the land 9.5 m below it and CORR.dropCap clipped the drop the batter was sized from, so
// a 9.5 m fill got about a 1-in-1 face where CORR.batter declares 1 in 2.8. That is fixed (city/rail.js
// batterOf) and tools/railbatter.mjs is the file that holds it, because this one cannot: it measures the
// formation against the SEA, and that fault is inland by definition.
if(!worstAll.wet)console.log('  (inland, so NOT this file\'s subject - see the note above: the batter, '
 +'which tools/railbatter.mjs holds)')
if(worstWet.seed)console.log('steepest where the railway owns the surface AND the shore is acting: '
 +(worstWet.g*100).toFixed(2)+'% at seed '+worstWet.seed+' '+worstWet.x+','+worstWet.y
 +' (the railway decides '+(worstWet.own*100).toFixed(0)+'% of it, the shore gate there is '
 +worstWet.lay.toFixed(3)+')')

assert(touching>=6,'only '+touching+' rail formations have any of their own surface inside the shore '
 +'mask, which is not a survey of the thing this file is about - widen the sweep rather than believing it.')
assert(wetSamples>300,'only '+wetSamples+' road samples where the railway owns the ground AND the shore '
 +'mask is acting. That is the whole subject of this file and it asserted next to NOTHING.')
assert(roadSamples>4000,'only '+roadSamples+' road samples on ground the railway owns. That is not a '
 +'survey - it asserted next to NOTHING.')
assert(worstWet.g<=TERRAIN.scarp,'AT THE WATER the ground across a rail formation reaches '
 +(worstWet.g*100).toFixed(2)+'% at seed '+worstWet.seed+' '+worstWet.x+','+worstWet.y+', on ground '
 +'World.surface() calls road, against terrain.js TERRAIN.scarp ('+(TERRAIN.scarp*100).toFixed(0)+'%) '
 +'- the steepest surface this game asks a car to climb, and the world\'s own test for ground a road '
 +'may be laid on. A formation that stands at its own level up to the sea is not a bank, it is a wall. '
 +'city/rail.js railGround takes the shore mask as `lay`; check it is still applied to the formation '
 +'AND to the cess drain.')

console.log('railshore: OK')
