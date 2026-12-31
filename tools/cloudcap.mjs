import assert from 'node:assert/strict'
import {generate} from '../city/world.js'
import {ridgeI,alpineRoute,trailX,trailSurface} from '../city/outdoors.js'
import {massif} from '../city/mountain.js'
import {ground} from '../city/terrain.js'
import {zone} from '../city/world.js'
import {startTour,tourStep} from '../city/tours.js'
// NOTHING BLOCKS THE FERN TRAIL, EXCEPT WHAT A FOOTPATH HAS ON IT.
//
// This used to be a bare `assert(Math.abs(o.x-b.x-trailX(j,o.y-b.y))>=6)` with no message at all, so
// when it went red all anybody got was "The expression evaluated to a falsy value". What it was
// finding, on 32 seeds out of 32, was a FIELD GATE standing exactly on the trail and a stile 4.2 m
// beside it - and city/outdoors.js puts them there on purpose and says so in its own comment: "which
// is also why the gate stands ON the trail at v 40 and the stile beside it, because that is where a
// boundary crosses a footpath". The code was right and the check was wrong twice over: a gate you
// walk through is the one thing that belongs in the middle of a path, and the 6 m it demanded was
// never the trail's width anyway - the bed is 3.5 m either side of the line, and the plants are laid
// at 4.4 to 4.9 m off it, inside the 6 and correctly outside the path.
//
// So what is asked now is what the line has to be TRUE OF, in two halves, and the trail's width comes
// out of city/outdoors.js's own trailSurface() rather than out of a number typed here:
//
//  1. NOTHING IS PLANTED IN THE PATH. Every blocking thing's CENTRE stands outside the bed - it is
//     beside the path, not on it. The gate is the single exception and it is named with its reason;
//     the run below insists a gate really is found in every world, because an exception nothing
//     exercises quietly becomes a blanket.
//  2. AND THE PATH STAYS WALKABLE. A thing whose centre is clear can still have a corner over the
//     edge, which is what a hedgerow looks like and is not a blocked path. Measured over 135 blocking
//     things on the fern chunks of four seeds, the worst any non-gate reaches into a 3.50 m half-bed
//     is 0.10 m (the stile at 4.2 m with a 1.6 m box) and the next is 0.08 (the gorse at 4.9 m with a
//     2 m box). EDGE_BITE is 0.5 - five times the worst real one and a seventh of the bed, so a thing
//     may brush the path and may not narrow it.
//
// THIS IS A WIDER ALLOWANCE THAN THE 6 M IT REPLACES AND THAT IS SAID OUT LOUD: the 6 was not a bound
// on the path at all, it was 2.5 m of imaginary verge beyond a 3.5 m bed, and it failed the gorse,
// the stile and the gate - three things city/outdoors.js places deliberately and correctly. What is
// asserted now is tighter where it matters (the centre test is against the bed the ground really
// has, not against a guess) and honest about the 0.5 m it does allow.
const ON_PATH=new Set(['fieldGate'])
const EDGE_BITE=.5
//
// ...AND THE SERPENTINE IS GROUND A CAR CAN CLIMB. The two asserts at the foot of this file were bare
// - `assert(maxGrade<.22)` and `assert(clearance>3)` - and when the first of them went red on
// 2026-12-31 all it said was "The expression evaluated to a falsy value". It took a bisect and an
// instrumented height field to find that the number was 0.786 on ONE seed of the 32 and that the
// place was the north flank of seed 32's mountain, where an airfield two chunks away had cut 11.42 m
// out of the benched road (city/airport.js FIELD.firm; AUDIT.md 2026-12-31). Every one of those steps
// was the check declining to say what it had measured and where. It says both now.
//
// What these two are TRUE OF: the serpentine is surveyed by mountain.js climb() to 15% a metre by
// construction, so the FINISHED GROUND along it reading steeper than that means something else has
// been at the ground after the bench was cut. 0.22 is that 0.15 plus the roll and crown a road
// surface is allowed to add on top of it.
let maxGrade=0,clearance=Infinity,gradeAt=null,clearAt=null
let bedHalf=0,gates=0,offPath=0,worstBite=0
for(let seed=1;seed<=32;seed++){
 const i=ridgeI(seed),M=massif(seed,i,6),blocks=[]
 assert(generate(seed,0,0).items.some(o=>o.type==='ramp'&&o.y===24))
 for(let u=i;u<i+3;u++)for(let j=3;j<=8;j++){
  const b=generate(seed,u,j)
  if(b.trail==='fern')for(const o of b.items){
   if(!o.block)continue
   const v=o.y-b.y, mid=trailX(j,v)
   // how wide the trail's bed actually is at this v, out of the surface rather than out of a constant
   let half=0
   for(let d=0;d<12;d+=.05){if(!trailSurface(b,mid+d,v))break;half=d}
   bedHalf=Math.max(bedHalf,half)
   if(ON_PATH.has(o.type)){gates++;continue}
   // The trail runs along v and wanders in u, so what matters across it is the item's u extent.
   const centre=Math.abs(o.x-b.x-mid), bite=Math.max(0,half-(centre-o.w/2))
   offPath++
   worstBite=Math.max(worstBite,bite)
   assert(centre>=half,'a '+o.type+' is planted at u='+(o.x-b.x).toFixed(1)+' v='+v.toFixed(1)+' in '
    +b.id+', '+centre.toFixed(2)+' m off the fern trail\'s line, and the bed itself runs '
    +half.toFixed(2)+' m either side of it - so the thing is standing IN the path. Only the gate you '
    +'walk through belongs in the middle of a footpath.')
   assert(bite<=EDGE_BITE,'a '+o.type+' at u='+(o.x-b.x).toFixed(1)+' v='+v.toFixed(1)+' in '+b.id
    +' reaches '+bite.toFixed(2)+' m into the fern trail, whose bed is only '+half.toFixed(2)
    +' m either side - brushing the edge is a hedgerow, '+bite.toFixed(2)+' m of a '+half.toFixed(2)
    +' m half-width is a narrowed path')
  }
  if(b.mtn)blocks.push(...b.items.filter(o=>o.block))
 }
 const g={seed,players:[{car:{}}],coins:0,emit(){},award(){}}
 assert(startTour(g,'alpine'))
 for(const v of alpineRoute(seed)){
  assert.equal(g.tour.views[g.tour.i].id,v.id)
  Object.assign(g.players[0].car,v);tourStep(g)
 }
 assert.equal(g.coins,50);assert.equal(g.tour,null)
 let last
 for(const [x,y] of M.pts){
  const h=ground(seed,x,y)
  if(last){
   const run=Math.hypot(x-last.x,y-last.y)||1,g=Math.abs(h-last.h)/run
   if(g>maxGrade){maxGrade=g;gradeAt={seed,x,y,h,px:last.x,py:last.y,ph:last.h,run,zone:zone(seed,Math.floor(x/48),Math.floor(y/48))}}
  }
  for(const o of blocks){
   const d=Math.hypot(Math.max(0,Math.abs(o.x-x)-o.w/2),Math.max(0,Math.abs(o.y-y)-o.l/2))
   if(d<clearance){clearance=d;clearAt={seed,type:o.type,ox:o.x,oy:o.y,x,y}}
  }
  last={x,y,h}
 }
}
console.log({maxGrade,clearance,bedHalf,gates,offPath,worstBite})
{
 const a=gradeAt
 assert(maxGrade<.22,'the serpentine mountain road climbs '+(100*maxGrade).toFixed(1)+'% of grade on '
  +'seed '+a.seed+', between ('+a.px.toFixed(1)+','+a.py.toFixed(1)+') at '+a.ph.toFixed(2)+' m and ('
  +a.x.toFixed(1)+','+a.y.toFixed(1)+') at '+a.h.toFixed(2)+' m - '+(a.h-a.ph).toFixed(2)+' m over '
  +a.run.toFixed(2)+' m of road, in a '+a.zone+' chunk. mountain.js climb() surveys this road to 15% a '
  +'metre BY CONSTRUCTION and cannot itself produce such a thing, so the bench was cut correctly and '
  +'something has been at the finished ground since: compare mtnHeight(M,x,y,under(seed,x,y),seed), '
  +'which is the bench, against ground(seed,x,y), which is what a car drives on. Every earthwork that '
  +'goes on after the bench is a suspect - the airfield\'s basin, the railway\'s formation, the coast '
  +'town, the still-water hold.')
}
{
 const c=clearAt
 assert(clearance>3,'a '+c.type+' at ('+c.ox.toFixed(1)+','+c.oy.toFixed(1)+') on seed '+c.seed+' stands '
  +clearance.toFixed(2)+' m from the serpentine road at ('+c.x.toFixed(1)+','+c.y.toFixed(1)+') - the '
  +'mountain road has to be driveable, and under 3 m of clearance is something a car meets head on')
}
// The exception has to be exercised and the rule has to have something to rule on: a world with no
// gate on the path, or with nothing blocking beside it, would pass the loop above by doing nothing.
assert(gates>=32,'only '+gates+' field gates stand on the fern trail across 32 seeds, so the "a gate '
 +'belongs on a footpath" exception is not being exercised and could have become a blanket')
assert(offPath>32,'only '+offPath+' blocking things were measured against the trail, so the clearance '
 +'rule is not really being tested')
assert(bedHalf>1&&bedHalf<6,'the fern trail\'s bed measures '+bedHalf.toFixed(2)+' m either side of '
 +'its line, which is a road or a goat track rather than a footpath')
