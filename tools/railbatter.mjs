#!/usr/bin/env node
// THE RAILWAY'S BANK IS AS STEEP AS THE CONSTANT BESIDE IT SAYS IT IS.
//
// `city/rail.js CORR.batter` is 2.8 and its comment reads "the fill side, 1 in this - loose stone will
// not stand steeper than about this". The code did not build that. The run the bank was given was
// `CORR.toe + CORR.batter * min(CORR.dropCap, |drop|)`, and BOTH halves of that were sized for a bank
// about five metres high: `drop` was read at a fixed CORR.sideAt = 15 m out, and CORR.dropCap = 5.5 m
// then clipped it. A 9.5 m fill therefore got the run of a 5.5 m one.
//
// WHAT THAT BUILT. Seed 413 at -1257.6,-1560, the shore mask there exactly 1.000 so no gate had any part
// in it, walking east from the line at x=-1272 on ground World.surface() calls road the whole way:
//
//     dx=10  61%      dx=14  84%      dx=18  72%
//     dx=12  73%      dx=16  78%      dx=20  48%
//
// against a 40% street budget and the 58% roadworthy ceiling, on country that is itself running at 3-5%
// out there. 76.08% at the sample `tools/railshore.mjs` reports. With the bank sized from the drop it
// really has to cover, the same section runs 34-39% from dx=14 to dx=34 and lands at dx=36.
//
// AND IT WAS A POPULATION, NOT A SITE. Over seeds 413, 7 and 4242: 770 of the 4,277 built fill faces in
// the world - 18.0% - had the clip biting, and between them it had taken 4.7 km of batter out of the
// world. That is the difference between a curiosity and a fault.
//
// ====================== WHY NOTHING THAT EXISTED COULD SAY THIS ======================
//
// `tools/rail.mjs` measures the LINE: its gradient along the track, its earthwork depths, its crossings,
// its model. A cross-section is at right angles to all of it. `tools/railshore.mjs` measures the
// formation against the SEA, and says so in its own closing note: the steepest figure it finds is
// usually this fault, inland, where its gate is 1.000 and has no say - it reports it by name and
// deliberately does not assert on it. `tools/roadgrade.mjs` would have seen it as a percentile, except
// that its sweep boxes reach i=-14..14 and 8..56 and seed 413's rail column is at i=-27: it never walks
// there. Measured, removing CORR.dropCap moves roadgrade's world total by TEN SAMPLES out of 1,923.
//
// So this file drives the cross-section, which is the thing none of them looks at.
//
// ====================== HOW IT ASKS ======================
//
// `city/terrain.js baseHeight` is the land with no earthwork on it, and it is the very function town()
// hands the railway - so driving `railGround` over it is the railway answering about its own input
// rather than a check restating its arithmetic. Nothing below names an expression in city/rail.js; the
// only two numbers read out of it are the two it DECLARES - `CORR.batter`, the slope, and `CORR.ramp`,
// the reach that tools/rail.mjs already treats as the corridor's width.
//
// WHAT A FACE IS ALLOWED TO BE, and it is not one number. Where the railway is handing the ground back,
// the slope is the GROUND'S, and the ground in this corridor reaches 135% on its own (seed 413
// -1266,-1560, with no railway in the world at all) - a check that forbade that would be failing on
// country, not on a bank. And where the land falls away faster than the corridor is wide, no bank at
// 1 in CORR.batter ever lands in it: that is a retaining wall or a viaduct, DECISIONS.md item 3 records
// it as Robert's, and §2 bounds those rather than exempting them. So a face may be as steep as the
// steepest of: the declared batter, the natural ground under that point, and the slope the room forces.
// Every one of the three is measured here or declared in city/rail.js; none is chosen in this file.
import assert from 'node:assert/strict'
import {B,zone} from '../city/world.js'
import {TERRAIN,baseHeight,scarp} from '../city/terrain.js'
import {railGround,railLine,railEarth,CORR} from '../city/rail.js'

const SEEDS=[413,7,4242]
const FACET=B/TERRAIN.cells          // 4 m, the mesh the ground is drawn and driven on (terrain.js scarp)
const DECL=1/CORR.batter             // the constant, as a gradient
const REACH=CORR.ramp                // the corridor's own declared width beyond the edge of the bed
const base=(s,a,b)=>baseHeight(s,a,b)
// the finished surface the railway hands back over that land, and the land itself
const railAt=(s,x,y)=>{const h=base(s,x,y);return railGround(s,x,y,h,base,1)}
const slopeOf=(f,s,x,y)=>Math.abs(f(s,x+FACET,y)-f(s,x-FACET,y))/(2*FACET)

let faces=0,built=0,noRoom=0,samples=0,bad=[],worst={g:0},worstRoom={g:0}
let overDecl=0,worstAdd={g:0}
const bins=[DECL,.45,.55,.7,.9,99],hist=new Map()
for(const seed of SEEDS){
 for(let c=-27;c<=27;c+=9)for(let j=-46;j<=46;j++){
  if(zone(seed,c,j)!=='Rail line')continue
  const L=railLine(seed,c,j);if(!L)continue
  for(let st=0;st<B;st+=FACET){
   const y=j*B+st
   const E=railEarth(seed,y,L,base)
   if(!E.taper)continue
   for(const sgn of [-1,1]){
    faces++
    // THE CREST, AND THE GROUND THE BANK HAS TO REACH. Both asked of the world: the first is what the
    // railway hands back at the edge of its own bed, the second is the land at the far side of the reach
    // the corridor declares. A bank is a fill only if the first stands above the second.
    const crest=railAt(seed,L.x+sgn*CORR.halfBed,y)
    const land=base(seed,L.x+sgn*(CORR.halfBed+REACH),y)
    const drop=crest-land
    if(drop<=.5)continue                       // nothing standing proud on this side at this station
    built++
    // the slope the room forces: the bank must shed `drop` within the reach or it does not land in the
    // corridor at all. Where this is over the declared batter there is no room for a bank at all.
    // ...measured over the run the bank really has, which is the reach less the shoulder outside the
    // ballast, because that is the run city/rail.js gives it when its own cap binds.
    const need=drop/(REACH-CORR.toe)
    if(need>DECL)noRoom++
    let face=0
    for(let t=0;t<=REACH;t+=.5){
     const x=L.x+sgn*(CORR.halfBed+t)
     const g=slopeOf(railAt,seed,x,y),nat=slopeOf(base,seed,x,y)
     samples++
     if(g>face)face=g
     // A FACET AVERAGE IS NOT A POINTWISE BOUND, and that distinction is the difference between a check
     // that is right and a check that fails on correct code. The surface is the land plus the bank, so
     // its slope at a point is somewhere between the land's and the bank's - but measured over a 4 m
     // facet, as terrain.js scarp measures everything a wheel meets, the two mix and the average can sit
     // above the larger of them when the land is rough inside the window. So the bank is held to adding
     // no more than its own declared slope ON TOP of whatever the land is doing across the same facet.
     // That is the statement with no tolerance in it, and it is the one the fault breaks by a mile: 84%
     // where the land runs 3-5% is not 35.7% on top of anything.
     // ...and the cess drain is deliberately in this same section: a CORR.ditch-deep ditch cannot change
     // the height across a facet by more than its own depth, so that is what it can add to a facet
     // gradient. Derived from the ditch city/rail.js declares, not a tolerance chosen to go green - and
     // it is 4.25 points where the fault this file exists for is 48 points over, so it hides nothing.
     const allowed=Math.max(DECL,need)+nat+CORR.ditch/(2*FACET)
     if(g>allowed+1e-6)bad.push([g,seed,x,y,allowed,nat,need])
     if(g>DECL+1e-6)overDecl++
     if(g>worst.g&&need<=DECL&&nat<=DECL)worst={g,seed,x,y,nat,need,drop}
     if(g-nat>worstAdd.g)worstAdd={g:g-nat,seed,x,y,nat,need,drop}
    }
    for(const b of bins)if(face<=b){hist.set(b,(hist.get(b)||0)+1);break}
    if(need>DECL&&need>worstRoom.g)worstRoom={g:need,seed,x:L.x,y,drop}
   }
  }
 }
}

console.log('rail cross-sections driven over city/terrain.js baseHeight, the land the railway is handed:')
console.log('  '+faces.toLocaleString()+' station-sides on '+SEEDS.length+' seeds, '+built.toLocaleString()
 +' of them standing more than 0.5 m proud at the edge of the bed; '+samples.toLocaleString()
 +' cross-slopes at 0.5 m out to the corridor\'s declared reach of '+REACH+' m')
console.log('  the declared batter is 1 in '+CORR.batter+' = '+(DECL*100).toFixed(1)+'%')
let lo=0
for(const b of bins){console.log('  banks whose steepest facet is '+(lo*100).toFixed(0).padStart(3)+'-'
 +(b>90?'inf':(b*100).toFixed(0))+'%:  '+(hist.get(b)||0).toLocaleString());lo=b}
console.log('  banks with no room for the declared slope inside the corridor: '+noRoom.toLocaleString()
 +' of '+built.toLocaleString()+' ('+(100*noRoom/built).toFixed(1)+'%)'
 +(worstRoom.seed?', worst needs 1 in '+(1/worstRoom.g).toFixed(2)+' for a '+worstRoom.drop.toFixed(1)
 +' m drop at seed '+worstRoom.seed+' '+worstRoom.x+','+worstRoom.y:''))
console.log('  steepest facet on a bank that HAD room, over ground that is gentler than the batter: '
 +(worst.g*100).toFixed(2)+'%'+(worst.seed?' at seed '+worst.seed+' '+worst.x.toFixed(1)+','+worst.y
 +' (the land there runs '+(worst.nat*100).toFixed(1)+'%, the drop is '+worst.drop.toFixed(1)+' m)':''))
console.log('  cross-slopes steeper than the declared batter anywhere: '+overDecl.toLocaleString()
 +' of '+samples.toLocaleString())
console.log('  most the railway adds to what the land under it is doing, across one facet: '
 +(worstAdd.g*100).toFixed(2)+'%'+(worstAdd.seed?' at seed '+worstAdd.seed+' '+worstAdd.x.toFixed(1)+','
 +worstAdd.y+' (the land there runs '+(worstAdd.nat*100).toFixed(1)+'%)':''))

// ---------------------------------------------------------------------------------------------
// §0. IT IS A SURVEY. A sweep that finds no bank asserts nothing, and "no X found" is usually
// "no X looked for" (AUDIT.md). These are the numbers the sweep above printed, held from below.
assert(built>faces/5,'only '+built+' of '+faces+' rail cross-sections stand clear of the ground they are '
 +'built on, which is not a survey of the railway\'s banks - widen the sweep rather than believing it. '
 +'(A SHARE, not a count: the count moves when the sweep or the world grows, and a count held fixed is a '
 +'floor that quietly stops meaning anything - AUDIT.md.)')
assert(samples>30000,'only '+samples+' cross-slopes measured. That asserted next to NOTHING.')
assert(noRoom<built*.2,'at '+noRoom+' of '+built+' the corridor has no room for a bank at 1 in '+CORR.batter
 +', which is more than a fifth of them: the exemption in §1 has stopped being an exception and is now '
 +'carrying the check. Either the corridor got narrower or the formation got taller.')

// ---------------------------------------------------------------------------------------------
// §1. THE BANK IS NO STEEPER THAN WHAT IT IS BUILT ON, OR THAN WHAT IT DECLARES.
//
// This is the assertion the fault breaks. Sized through CORR.dropCap the face reaches 84% across country
// running at 3-5%, which is neither the ground's slope nor the declared batter nor anything the room
// forces. Mutation-tested in this file's own record: restoring the clip turns this red at seed 413
// -1257.6,-1560, naming the place and all three of the things the face is allowed to be.
if(bad.length){
 bad.sort((p,q)=>q[0]-p[0])
 const [g,seed,x,y,allowed,nat,need]=bad[0]
 assert(false,'the railway hands back a cross-slope of '+(g*100).toFixed(2)+'% at seed '+seed+' '
  +x.toFixed(1)+','+y+', '+Math.abs(x-(Math.round((x-24)/(9*B))*(9*B)+24)).toFixed(1)+' m out from its own '
  +'centre line, and '+bad.length+' samples in all are over. The steepest it is allowed to be there is '
  +(allowed*100).toFixed(2)+'%: the larger of city/rail.js CORR.batter ('+(DECL*100).toFixed(1)
  +'%) and the slope the corridor\'s own '+REACH+' m of room forces for the drop there ('
  +(need*100).toFixed(1)+'%), on top of what the land under it is doing across the same facet ('
  +(nat*100).toFixed(1)+'%) and what the cess drain can add to one ('+(100*CORR.ditch/(2*FACET)).toFixed(2)
  +'%). A bank steeper than that is a bank sized from something other than the drop '
  +'it has to cover - check that the run the '
  +'batter is given still follows that drop instead of a constant, and that the face is one slope for '
  +'the whole station rather than one worked out per point, which makes it steepen as the hill falls.')
}

// ---------------------------------------------------------------------------------------------
// §2. AND THE BANK LANDS INSIDE THE CORRIDOR IT DECLARES.
//
// CORR.ramp is read by tools/rail.mjs as "further out than this the corridor moves no ground" - it is
// how that file tells a launch off the railway's own hump from a launch out on the crossing road. A bank
// sized from a real drop can run a long way, so that reading has to stay true: measured, 2,974 of 3,048
// station-sides are inside 5 cm of the natural ground at the declared edge and the worst is 0.27 m.
// Without this, a batter that quietly reached 68 m would leave rail.mjs classifying launches by a number
// that had stopped being the truth - the sixth way a check goes blind, planted on purpose.
{
 let leak=0,at=null
 for(const seed of SEEDS)for(let c=-27;c<=27;c+=9)for(let j=-46;j<=46;j++){
  if(zone(seed,c,j)!=='Rail line')continue
  const L=railLine(seed,c,j);if(!L)continue
  for(let st=0;st<B;st+=FACET){
   const y=j*B+st
   for(const sgn of [-1,1]){
    const x=L.x+sgn*(CORR.halfBed+REACH)
    const v=Math.abs(railAt(seed,x,y)-base(seed,x,y))
    if(v>leak){leak=v;at={seed,x,y}}
   }
  }
 }
 console.log('  most ground the railway still moves at the corridor\'s declared edge ('
  +(CORR.halfBed+REACH).toFixed(1)+' m out): '+leak.toFixed(3)+' m'
  +(at?' at seed '+at.seed+' '+at.x.toFixed(1)+','+at.y:''))
 assert(leak<.5,'the railway still moves the ground by '+leak.toFixed(2)+' m at '+(CORR.halfBed+REACH).toFixed(1)
  +' m from its centre line'+(at?' (seed '+at.seed+' '+at.x.toFixed(1)+','+at.y+')':'')+', which is the '
  +'outside of the reach CORR.ramp declares and tools/rail.mjs reads as the edge of the corridor. An '
  +'earthwork that reaches past its own declared width makes every check that uses that width measure '
  +'the wrong thing.')
}

console.log('railbatter: OK')
