// CAN A CAR DRIVE THE LENGTH OF A RUNWAY? - the standard the airfield's pavement is held to instead
// of the street budget.
//
// Robert: "an airfield surface is not a street... The runway, taxiway and apron are still fully
// drivable by a car - a player can and will drive onto them, and driving the length of a runway must
// stay smooth. That is a hard requirement, not a nice-to-have." And: those pavements stop being
// counted in the population that measures whether ORDINARY ROAD is drivable, because they are not
// ordinary road and the street budget was never written for them.
//
// THIS FILE IS THE OTHER HALF OF THAT TRADE. tools/roadgrade.mjs now withdraws airfield movement
// surface from its sweep (PAVEMENT_NOT_STREET there, metered and capped). An exclusion that hands
// the ground to nobody is a hole in the checks, so this names the new owner and holds it to MORE
// than the street ever was:
//
//   1. EVERY SAMPLE OF THE PAVEMENT IS DRIVABLE GROUND. Not a share, not a budget: zero samples that
//      terrain.js roadworthy() refuses, on any strip, on any field, on any seed. The street network
//      is allowed a measured handful of cliffs (roadgrade's bar is 0.20% of its gradients) because
//      nobody has yet routed streets around ground they cannot climb. A runway is built, not routed.
//   2. NO STEP ALONG A STRIP. The wheel meets the 4 m facet mesh, so the gradient is measured
//      between samples 2 m apart, exactly as roadgrade measures a street's.
//   3. AND IT IS DRIVEN. The whole length of every runway, flat out, with city/physics.js - the
//      game's own car loop, the rig tools/airtime.mjs and tools/stuntspots.mjs drive. A car that
//      leaves the ground on a runway has found something no gradient percentile was going to report.
//
// WHAT IT FOUND, AND WHY IT EXISTS. DECISIONS.md item 5 said the places roadworthy() bites on an
// airfield are "THE PAVEMENT ITSELF" and that a field "is now graded". The first half is true - 78
// of the 86 Airport rejections were on pavement, 68 of them on the runway, and NONE on the perimeter
// streets. The second half was not. Measured over 44 airfields on seeds 413, 7 and 4242 before this
// work: the worst step along a runway was a median 38.2%, 19 of 44 runways over 40% and 8 of 44 over
// the 58% roadworthy ceiling, the worst 72.5%, with runways falling up to 10.6 m end to end. The
// last 16 m of the strip was a ramp into the perimeter street, on half the airfields in the game,
// and nothing said so: tools/flatbydecision.mjs measures the "usable strip" with 10 m trimmed off
// each end, which is exactly the ground the fault is on, and reports the kerb-to-kerb figure without
// asserting it. That is the third way a check goes blind - it samples where the fault is not.
//
// The cause and the fix are in city/airport.js APT_CLEAR. This file is what stops it coming back.
//
// AND IT WAS WATCHED FAILING. Run against the tree before that fix - with nothing changed but the two
// exports it imports grafted on, so it is the OLD WORLD and not an old file list - it exits 1 on all
// four counts at once: 18 samples refused by roadworthy(), a 72.5% step, a 38.1% median field, and a
// car 9.27 m in the air. A check nobody has seen red is a decoration.
import assert from 'node:assert/strict'
import {budget} from './deadline.mjs'
const clock=await budget('runway',300,'the airfield pavement sweep')
import {ground,scarp,roadworthy,TERRAIN} from '../city/terrain.js'
import {B,World,zone} from '../city/world.js'
import {airport,aptPave,FIELD,APT_CLEAR} from '../city/airport.js'
import {car,move,axlePose,slopePush,crestLift} from '../city/physics.js'

// The three seeds every terrain check in this repository uses: 413 is the world Robert photographs.
const SEEDS=[413,7,4242]
// How far out to look for airfields. Not a box the sweep walks - zone() is pure and costs nothing,
// so the fields are FOUND and then only their own chunks are streamed. The radius is the same 60 as
// tools/apron.mjs and tools/flatbydecision.mjs, and for the reason both of them record: world.js
// picks a district from the shape of the ground under it, so a box round the start is a pinned place.
const SEARCH=60
// Examine at least this many fields, or the run has not passed, it has not looked.
const MIN_FIELDS=20
// Samples along a strip. 2 m is roadgrade's STEP: a car at 30 m/s covers it in four frames, so a
// gradient measured across it is something a driver meets rather than a statistic.
const STEP=2
// THE STEP ALONG A STRIP, and why it is not the street's 40%. This is pavement somebody graded to an
// aircraft's gradients; city/airport.js fits the formation to 1.25% along and 1.5% across, and the
// crown and the 4 m facet mesh go on top of that. Measured on the tree this was written for, the
// worst step on any strip of any field on any seed is 8.0% and the median field's is 1.4%. The bar
// is set at 20% - GEOGRAPHY.md's ceiling for an exceptional steep STREET, which a runway must never
// need - so it has room for the facets and for the land moving under it, and still fails by a factor
// of three and a half on the build this work started from.
const STRIP_STEP=.20
// ...and what the MEDIAN field must manage, which is the honest headline and barely moves. Same
// device tools/flatbydecision.mjs uses, same reason: the worst site can be argued about, a typical
// one cannot.
const STRIP_MEDIAN=.05

const fail=[]
const need=(ok,msg)=>{if(!ok)fail.push(msg)}

// ---------------------------------------------------------------------------------------------
// THE FIELDS. Asked of zone(), nearest the start first, so the sample is the same every run and is
// the part of the world a player actually reaches.
function fieldsOf(seed){
 const out=[]
 for(let i=-SEARCH;i<=SEARCH;i++)for(let j=-SEARCH;j<=SEARCH;j++){
  if(zone(seed,i,j)!=='Airport')continue
  const bi=Math.floor(i/3),bj=Math.floor(j/3),k=bi+','+bj
  if(!out.some(f=>f.k===k))out.push({k,bi,bj,d:Math.hypot(bi*3+1.5,bj*3+1.5)})
 }
 out.sort((a,b)=>a.d-b.d||a.k.localeCompare(b.k))
 return out
}

// ---------------------------------------------------------------------------------------------
// 3's rig: one tick of city/game.js's car loop, in its order. Copied from tools/airtime.mjs, which
// copied it from tools/stuntspots.mjs - the only honest measure of what this ground does to a car is
// the world's own physics, and a third idea of how to step a car would be a third thing to go stale.
// There is no ramp here, so the ramp terms airtime.mjs carries are left out rather than stubbed.
const H=1/120
function step(seed,a,cmd){
 a.G=ground(seed,a.x,a.y); const gh=a.gh??a.G
 move(a,cmd,'road',H)
 const G=ground(seed,a.x,a.y);a.gh=G; const dG=G-gh
 if(a.z>.02||a.vz>.01){a.z=Math.max(0,a.z-dG)}
 else{
  const pose=axlePose(a,(x,y)=>ground(seed,x,y),G)
  const lift=crestLift(a,pose.grade,a.v,H)
  if(lift!==null){a.vz=lift;a.z=.03;a.air=0}
  else slopePush(a,pose.grade,pose.cross,H)
 }
}
// Drive from one threshold to the other at `speed` and report the worst the car left the ground by,
// and how far down the strip it got. `ang` is the heading: the runway runs along x, so east is
// +PI/2 in this game's convention (x = sin(a), y = cos(a) - city/physics.js).
function drive(seed,A,speed,east){
 const [[ax,ay],[bx]]=A.lines[0].pts
 const len=bx-ax
 const ang=east?Math.PI/2:-Math.PI/2
 const a=car(1,'player','sedan',east?ax+1:bx-1,ay,ang,speed)
 a.vx=Math.sin(ang)*speed;a.vy=Math.cos(ang)*speed
 let airborne=0,at=null,travelled=0
 const x0=a.x
 for(let k=0;k<4000;k++){
  step(seed,a,{turn:0,gas:1,brake:0})
  travelled=Math.abs(a.x-x0)
  if(a.z>airborne){airborne=a.z;at=[Math.round(a.x),Math.round(a.y)]}
  if(travelled>=len-2)break
  if(Math.abs(a.y-ay)>8)break           // wandered off the strip: not this check's question
 }
 return {airborne,at,travelled,len}
}

// ---------------------------------------------------------------------------------------------
let fields=0,samples=0,strips=0
let worstSample={g:0,at:null,seed:null,what:null}
let refused=0,firstRefused=null
let worstStep={g:0,at:null,seed:null,what:null,key:null}
const stepByField=[]
let worstAir={z:0,at:null,seed:null,key:null,speed:null}
let drives=0,shortDrive=null

for(const seed of SEEDS){
 const w=new World(seed)
 const list=fieldsOf(seed)
 for(const F of list){
  clock.at('seed '+seed+', airfield '+F.k)
  const A=airport(F.bi*3,F.bj*3)
  w.stream(A.x0+72,A.y0+72,3)
  fields++
  let fieldWorst=0
  for(const L of A.lines){
   // the access road is a STREET and is measured as one, by the street checks, exactly as
   // city/airport.js and tools/flatbydecision.mjs have always said.
   if(L.road)continue
   const what=L.runway?'the runway':L.apron?'the apron':'a taxiway'
   for(let k=1;k<L.pts.length;k++){
    const [px,py]=L.pts[k-1],[qx,qy]=L.pts[k],seg=Math.hypot(qx-px,qy-py)
    if(seg<STEP)continue
    strips++
    const n=Math.max(1,Math.round(seg/STEP))
    let prev=null
    for(let m=0;m<=n;m++){
     const x=px+(qx-px)*m/n,y=py+(qy-py)*m/n
     samples++
     // 1. the world's own test, on the pavement itself
     const sc=scarp(seed,x,y)
     if(sc>worstSample.g)worstSample={g:sc,at:[x,y],seed,what}
     if(!roadworthy(seed,x,y)){refused++;firstRefused??=what+' at '+x+','+y+' (seed '+seed+', '+sc.toFixed(2)+')'}
     // ...and it really is pavement the world calls road, asked of the world and not of this file
     if(m===Math.floor(n/2)&&w.surface(x,y)!=='road')
      need(false,'World.surface() no longer calls '+what+' at '+x+','+y+' (seed '+seed+') road. A car '
       +'reads grip off that answer (city/physics.js move), so a runway that stopped being road is a '
       +'runway a car slides off. The pavement is withdrawn from the STREET CHECKS, never from the world.')
     if(!aptPave(seed,x,y))
      need(false,'city/airport.js aptPave() does not recognise its own '+what+' at '+x+','+y+' (seed '
       +seed+'). That is the predicate tools/roadgrade.mjs withdraws pavement by, so if it has stopped '
       +'matching the lines airport() lays, the exclusion and the thing it excuses have come apart.')
     // 2. no step along the strip
     const z=ground(seed,x,y)
     if(prev!==null){
      const g=Math.abs(z-prev)/(seg/n)
      if(g>fieldWorst)fieldWorst=g
      if(g>worstStep.g)worstStep={g,at:[x,y],seed,what,key:F.k}
     }
     prev=z
    }
   }
  }
  stepByField.push(fieldWorst)
  // 3. AND IT IS DRIVEN, both ways, at the speed a player arrives at. A sedan's road limit is about
  //    40 m/s; 34 is what it reaches on a straight, and a slow pass is here because a low speed lets
  //    the suspension follow a step the fast pass flies over.
  for(const speed of [18,34])for(const east of [true,false]){
   const r=drive(seed,A,speed,east)
   drives++
   if(r.travelled<r.len-6&&!shortDrive)shortDrive=F.k+' (seed '+seed+'), '+r.travelled.toFixed(0)
    +' m of '+r.len.toFixed(0)+' at '+speed+' m/s'
   if(r.airborne>worstAir.z)worstAir={z:r.airborne,at:r.at,seed,key:F.k,speed}
  }
 }
}

// ---------------------------------------------------------------------------------------------
const med=[...stepByField].sort((a,b)=>a-b)[stepByField.length>>1]??NaN
console.log('AIRFIELD PAVEMENT - seeds '+SEEDS.join(', '))
console.log('  '+fields+' airfields, '+strips+' strips, '+samples.toLocaleString()+' samples every '+STEP+' m'
 +'   (threshold clearance city/airport.js APT_CLEAR = '+APT_CLEAR+' m, so the strip is '+(3*B-2*APT_CLEAR)+' m)')
console.log('  steepest facet on any pavement: '+(worstSample.g*100).toFixed(1)+'% of the '
 +(TERRAIN.scarp*100).toFixed(0)+'% roadworthy() ceiling'
 +(worstSample.at?', at seed '+worstSample.seed+' '+worstSample.at+' ('+worstSample.what+')':''))
console.log('  worst step along a strip: '+(worstStep.g*100).toFixed(1)+'%'
 +(worstStep.at?' at seed '+worstStep.seed+' '+worstStep.at+' ('+worstStep.what+', field '+worstStep.key+')':'')
 +'   median field '+(med*100).toFixed(1)+'%   (bars '+(STRIP_STEP*100)+'% / '+(STRIP_MEDIAN*100)+'%)')
console.log('  '+drives+' runway drives with city/physics.js: the car left the ground by at most '
 +worstAir.z.toFixed(3)+' m'+(worstAir.at?' at seed '+worstAir.seed+' '+worstAir.at+' ('+worstAir.speed+' m/s, field '+worstAir.key+')':''))

// 0. DID IT LOOK AT ANYTHING?
need(fields>=MIN_FIELDS,'only '+fields+' airfields found within '+SEARCH+' chunks of the start across '
 +SEEDS.length+' seeds, against '+MIN_FIELDS+'. Either world.js has stopped making them or this sweep has '
 +'stopped finding them - and either way this run has not passed, it has not looked.')
need(samples>400*Math.max(1,fields/10),'only '+samples+' pavement samples over '+fields+' airfields. The '
 +'strips have got very short or airport() has stopped handing its lines back.')
need(!shortDrive,'a car could not be driven the length of a runway: '+shortDrive+'. Either the strip is '
 +'no longer straight along x or the car is being stopped by something on it - tools/apron.mjs owns '
 +'"nothing solid on the runway", and this is the same promise measured from the driving seat.')

// 1. EVERY SAMPLE DRIVABLE GROUND.
need(refused===0,refused+' of '+samples.toLocaleString()+' airfield pavement samples are on ground '
 +'city/terrain.js roadworthy() refuses a road on - first '+firstRefused+'. This is an absolute zero and '
 +'it is meant to be: tools/roadgrade.mjs withdraws this pavement from the street network it measures, '
 +'on the stated grounds that an airfield surface is built rather than routed and is held to a stricter '
 +'standard here. The moment one sample of it is a cliff, that trade is a hole in the checks instead of '
 +'a trade. The cause is city/airport.js - either APT_CLEAR no longer leaves the earthwork room to land in '
 +'front of the threshold, or the formation is not reaching the pavement.')

// 2. NO STEP ALONG A STRIP.
need(worstStep.g<=STRIP_STEP,'the worst step along an airfield strip is '+(worstStep.g*100).toFixed(1)
 +'% - '+worstStep.what+' at '+worstStep.at+' on seed '+worstStep.seed+', field '+worstStep.key+' - against '
 +'a bar of '+(STRIP_STEP*100)+'%. city/airport.js grades the formation to '+(FIELD.grade*100).toFixed(2)
 +'% along and '+(FIELD.cross*100).toFixed(1)+'% across, so anything near this bar means the pavement has '
 +'stopped following the formation. It did exactly that before APT_CLEAR existed: the strip was laid out to '
 +'the carriageway of the perimeter street, `room` then refused the platform any deviation in its last '
 +'10 m, and the formation was dragged down to the lakebed over the runway\'s own last 16 m.')
need(med<=STRIP_MEDIAN,'the MEDIAN airfield\'s worst step is '+(med*100).toFixed(1)+'% against a bar of '
 +(STRIP_MEDIAN*100)+'%. The worst field can be argued about; the median cannot - a typical runway in '
 +'this world is not smooth.')

// 3. AND IT IS DRIVEN.
// city/game.js launches a car when the ground's rate of climb drops by more than a metre a second in a
// frame, and city/physics.js crestLift() is what does it. Over a crest on a graded strip the wheels may
// unweight by a few centimetres, which is the suspension and not a jump; a tenth of a metre is a jump.
need(worstAir.z<=.1,'a car driven along a runway at '+worstAir.speed+' m/s left the ground by '
 +worstAir.z.toFixed(2)+' m at '+worstAir.at+' (seed '+worstAir.seed+', field '+worstAir.key+'). '
 +'city/physics.js crestLift() launches a car off a crest, and a runway is the one surface in this game '
 +'where that must never happen - it is the longest straight a player can find and they will take it '
 +'flat out. A gradient percentile would not have reported this; only driving it does.')

for(const m of fail)console.log('  - '+m)
assert(!fail.length,fail.length+' airfield pavement problem(s), first: '+fail[0])
console.log('runway: '+fields+' airfields over '+SEEDS.length+' seeds · every one of '+samples.toLocaleString()
 +' pavement samples is ground terrain.js roadworthy() accepts · worst step along a strip '
 +(worstStep.g*100).toFixed(1)+'%, median field '+(med*100).toFixed(1)+'% · '+drives+' runway drives with the '
 +'game\'s own physics and the car never left the ground by more than '+worstAir.z.toFixed(3)+' m')
