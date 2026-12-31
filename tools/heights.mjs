#!/usr/bin/env node
// IS THE HEIGHTS A HILL, OR A HILL ON A HILL?
//
// city/terrain.js hillOf() puts a dome in the middle of every 3 x 3 block of The Heights and
// baseHeight() adds it to the ground AFTER everything else. `useGround` hands city/alignment.js's
// earthworks `under(seed,x,y,1e4)` - "the ground before any mountain, hill or gorge on it" - so no
// street across one of these domes is ever graded into it, and a 96 m dome is squarely inside the
// 48-150 m band the earthworks exist to cut through. Its gradient is therefore added WHOLE to
// whatever the land was already doing.
//
// That was harmless while a district was a coin toss, which is what world.js pickArea used to be. It
// stopped being harmless when `suit` started choosing The Heights FOR hillside ground: every dome now
// stands on a slope by construction and the two gradients add. Measured on the shipped build, seed
// 413, the block at chunks (-18..-16, 63..65) - its western column is a bay, so this is the narrow
// variant, 10 m over a 48 m radius: the land climbs out of the bay channel at 19-24%, the dome adds
// its own 16% over the SAME 48 m, and the street up it reads 42.3% along y=3120 and 40.4% between two
// of tools/geography.mjs's samples 2.2 m apart. Both past the 40% that file calls a cliff.
//
// WHY NOTHING LOCAL FIXES IT, measured, so nobody spends the afternoon again: a shore fade on the
// dome long enough to help (144 m) costs the crest 4 of its 7.9 m and still leaves 34.7%; a SHORT one
// makes it worse (48.9% at 60 m, because a fade is itself a gradient); and deriving the shore mask's
// own run from the height it hands back moves it by one point. GEOGRAPHY.md reached the same
// conclusion about the 52% at 864,64 - no local operator reduces a sustained gradient between two
// fixed endpoints.
//
// So hillOf asks what is already there. This file holds that it keeps asking, and that the answer
// still leaves The Heights a hill.
import assert from 'node:assert/strict'
import {World,zone,B} from '../city/world.js'
import {ground,hillAt,under,TERRAIN} from '../city/terrain.js'

const SEEDS=[413,7,4242]
// THE TARGET AND THE BOUND ARE TWO DIFFERENT NUMBERS HERE, AND SAYING SO IS THE POINT.
//
// TARGET is tools/geography.mjs CLIFF - 40%, the steepest this repository is willing to call a road
// at the resolution the ground mesh is drawn at. It is reported against and it is NOT met: the worst
// street across a Heights dome measures 47.12% on seed 413 at -1336,384, and that is the LAND under
// the dome, not the dome. Squeezing the dome further does not reach it - sizing it by the land's
// own GRADIENT instead of its relief was built and measured and gets to 41.09% while dropping five
// more domes, which buys six points for a sixth of the district's landform. GEOGRAPHY.md records why
// the rest is not available from here: no local operator reduces a sustained gradient between two
// fixed endpoints, and the answer is to route the street round it.
//
// BOUND is the world's own: city/terrain.js TERRAIN.scarp, which is city/physics.js RAMP_CHEEK - the
// slope of the steep END of a stunt ramp, and so the steepest surface the game ever deliberately asks
// a car to drive up. A street past that is the broken promise `roadworthy()` exists to refuse. On the
// shipped build this file measures 87.52% at -1064,-1008 on seed 4242, which is half as steep again
// as the steepest ramp in the game, so the bound FAILS on the tree this check was written against.
// It is a bound and not a bar fitted to today's reading: nothing here was tuned to pass it.
const CEIL=TERRAIN.scarp
const TARGET=.40          // tools/geography.mjs CLIFF - reported, not asserted. See above.
const SPAN=40            // chunk indices swept either side of the origin
const fx=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):String(v)
const fail=[]
const need=(ok,m)=>{if(!ok)fail.push(m)}

console.log('=== heights: is The Heights a hill, or a hill on a hill? ===')

let blocks=0,built=0,dropped=0,worstStep={g:0,at:null,seed:null,r:0,lift:0},reliefKept=[]
let pairsSeen=0,pairsOnDome=0
const onHill=[]
for(const seed of SEEDS){
 const w=new World(seed),seen=new Set()
 for(let i=-SPAN;i<=SPAN;i++)for(let j=-SPAN;j<=SPAN+30;j++){
  if(zone(seed,i,j)!=='The Heights')continue
  const key=Math.floor(i/3)+','+Math.floor(j/3)
  if(seen.has(key))continue
  seen.add(key);blocks++
  const hl=hillAt(seed,i,j)
  // the land's own relief across the footprint the dome would have had, read the way hillOf reads it
  const probe=(h)=>{
   let lo=1/0,hi=-1/0
   for(let a=-1;a<=1;a+=.5)for(let b=-1;b<=1;b+=.5){
    if(Math.hypot(a,b)>1)continue
    const v=under(seed,h.x+a*h.rx,h.y+b*h.ry,1e4)
    if(v<lo)lo=v;if(v>hi)hi=v
   }
   return hi-lo
  }
  if(!hl){dropped++;continue}
  built++
  reliefKept.push(probe(hl))
  onHill.push({seed,hl})
  // ...and the streets ACROSS it, on the 4 m lattice the ground mesh is built on, every 2 m, which is
  // the resolution a facet's own pitch shows at (tools/roadgrade.mjs, tools/geography.mjs CLIFF)
  //
  // ON THE DOME, AND ONLY ON THE DOME - 2026-12-31, and this is the whole of why part 2 went red.
  //
  // The sweep lines are laid on the 48 m lattice and run n*B either side, so they reach
  // `ceil(ry/B)*B` PLUS whatever the snap to the lattice adds - up to 120 m from a dome of radius 72.
  // Both samples of a pair could therefore be well outside the dome, and 11,919 of the 18,350 pairs
  // this sweep collected were. What it reported on 2026-12-31 was 67.45% at -866,2640: 138.9 m from
  // the dome it was swept for, at 1.93 times its radius, in an Open ocean chunk, on a road where
  // `hillOf`'s dome raises the ground by EXACTLY 0.000 m. The step is real - it is a road crossing
  // the seam between an ocean chunk held at sea level and a bay chunk whose land stands at 2.9 m -
  // but it is not this file's and never was, and the message part 2 printed about it ("the dome is
  // added to the land after the earthworks, so its gradient and the land's add") was simply false of
  // that point. A check that explains a fault it did not measure teaches the next person to stop
  // reading it.
  //
  // THAT FAULT HAS AN OWNER AND IT IS NOT THIS FILE. tools/roadgrade.mjs walks every road in the
  // world and holds the share of samples steeper than 40% to a measured bar; a sweep of 121 x 121
  // chunks of seed 413 finds 833 road steps past TERRAIN.scarp, spread over fifteen zone pairs with
  // the water bodies, the rail line and the airfields at the top of the list. This file is about one
  // of them: a dome `hillOf` put there. So the pair is measured when BOTH its samples stand on that
  // dome, where its gradient is something this rule can answer for - which still leaves 6,431 pairs.
  //
  // (d is the normalised radius hillOf's own dome uses, `(1-d*d)**2` for d<1 and nothing beyond, so
  //  d<=1 is not a margin chosen here - it is the exact support of the thing under test, and the
  //  dome's gradient is zero at its edge, so nothing is lost at the boundary.)
  for(const vertical of [false,true]){
   for(let n=-Math.ceil(hl[vertical?'rx':'ry']/B);n<=Math.ceil(hl[vertical?'rx':'ry']/B);n++){
    const line=B*Math.round((vertical?hl.x:hl.y)/B)+n*B
    let prev=null
    for(let t=-(vertical?hl.ry:hl.rx);t<=(vertical?hl.ry:hl.rx);t+=2){
     const x=vertical?line:hl.x+t, y=vertical?hl.y+t:line
     if(w.surface(x,y)!=='road'){prev=null;continue}
     const g=ground(seed,x,y), d=Math.hypot((x-hl.x)/hl.rx,(y-hl.y)/hl.ry)
     if(prev!==null){
      pairsSeen++
      if(d<=1&&prev.d<=1){
       pairsOnDome++
       const s=Math.abs(g-prev.g)/2
       if(s>worstStep.g)worstStep={g:s,at:x+','+y,seed,r:d,lift:hl.top*(1-d*d)**2}
      }
     }
     prev={g,d}
    }
   }
  }
 }
}
reliefKept.sort((a,b)=>a-b)
const q=p=>reliefKept.length?reliefKept[Math.min(reliefKept.length-1,Math.floor(p*reliefKept.length))]:NaN
console.log('  '+blocks+' Heights blocks on seeds '+SEEDS.join(', ')+': '+built+' carry a hill, '+dropped
 +' do not (the land already had the relief)')
console.log('  the land\'s own relief across the footprint of a hill that WAS built: min '+fx(q(0))
 +' m, median '+fx(q(.5))+' m, max '+fx(q(.999))+' m')
console.log('  '+pairsOnDome.toLocaleString()+' of '+pairsSeen.toLocaleString()+' sampled pairs have BOTH '
 +'samples on a dome; the rest are road the sweep lines reach past it and belong to tools/roadgrade.mjs')
console.log('  steepest 2 m step on a street across one: '+fx(worstStep.g*100,2)+'% at '+worstStep.at
 +' (seed '+worstStep.seed+') - bound '+fx(CEIL*100,0)+'% (TERRAIN.scarp, the steepest ramp in the game), '
 +'target '+(TARGET*100)+'% (tools/geography.mjs CLIFF)'+(worstStep.g>TARGET?' - OVER THE TARGET, and the '
 +'excess is the land under the dome; see the note at the top of this file':''))

// 1. THE RULE STILL HOLDS. A hill that was built stands on land with less relief than its own height,
//    which is the whole of the rule - stated against the hill's own top, not against a number.
//    MUTATION: delete the `if(hi-lo>=h.top)h=null` block in city/terrain.js hillOf - part 1 goes red
//    naming a block whose land already rises further than the dome would have raised it.
{
 let bad=null
 for(const {seed,hl} of onHill){
  let lo=1/0,hi=-1/0
  for(let a=-1;a<=1;a+=.5)for(let b=-1;b<=1;b+=.5){
   if(Math.hypot(a,b)>1)continue
   const v=under(seed,hl.x+a*hl.rx,hl.y+b*hl.ry,1e4)
   if(v<lo)lo=v;if(v>hi)hi=v
  }
  if(hi-lo>=hl.top&&(!bad||hi-lo>bad.r))bad={r:hi-lo,top:hl.top,at:hl.x+','+hl.y,seed}
 }
 need(!bad,'city/terrain.js built a '+(bad?fx(bad.top):'?')+' m Heights dome at '+(bad?bad.at:'?')+' (seed '
  +(bad?bad.seed:'?')+') on land whose own relief across the same footprint is already '+(bad?fx(bad.r):'?')
  +' m. The land first, then what is built on it: a block that is already a hill does not need a second one, '
  +'and the dome goes on after the earthworks so nothing grades the streets into it.')
}

// 2. AND THE STREETS ON THE ONES THAT WERE BUILT CAN BE DRIVEN. This is the behavioural half, and the
//    one that fails on the shipped build: 42.3% at -794,3120 on seed 413.
//    MUTATION: as part 1.
need(worstStep.g<=CEIL,'a street across a Heights hill climbs '+fx(worstStep.g*100,2)+'% between two samples '
 +'2 m apart at '+worstStep.at+' (seed '+worstStep.seed+'), at '+fx(worstStep.r)+' of the dome\'s own radius '
 +'where it lifts the ground '+fx(worstStep.lift)+' m, past the '+fx(CEIL*100,0)+'% of city/physics.js '
 +'RAMP_CHEEK - the steepest surface the game ever deliberately asks a car to drive up, and what '
 +'terrain.js roadworthy() refuses a road on. The dome is added to the land after the earthworks, so its '
 +'gradient and the land\'s add and nothing grades the street into either.')

// 3. ...AND THE DISTRICT IS STILL A HILL DISTRICT. A rule that quietly deletes every dome in the world
//    would pass parts 1 and 2 and be a worse answer than the fault. Asserted as a SHARE, because the
//    count depends on how much world is swept.
// (the share is NOT the measure of the rule: most of the blocks without a dome never had one, because
//  hillOf also refuses a block whose three columns are not all Heights - the bay runs down every ninth
//  - and one an expressway crosses. On the shipped build 46 of these 102 blocks carry a dome; with the
//  rule, 33. So the rule drops 13, and the bar below is about THOSE.)
console.log('  share of Heights blocks that carry a dome: '+(100*built/Math.max(1,blocks)).toFixed(0)
 +'% ('+built+' of '+blocks+'; 45% - 46 of 102 - on the build this rule was written against)')
need(pairsOnDome>=500,'only '+pairsOnDome+' sampled pairs fell on a dome at all, out of '+pairsSeen
 +' the sweep collected. Part 2 is then asserting almost nothing: either the domes have stopped having '
 +'streets on them or the footprint test above is wrong.')
need(blocks>=20,'only '+blocks+' Heights blocks were found in a '+(2*SPAN+1)+' x '+(2*SPAN+31)+' chunk sweep of '
 +SEEDS.length+' seeds - that is not a survey of the district.')
need(built>=20,'only '+built+' Heights domes are built in the whole sweep, against the 46 the build before this '
 +'rule placed. The rule is meant to skip the blocks whose land is already a hill, not to delete the district\'s '
 +'own landform: if it is taking most of them then the dome is the wrong size for the land world.js suit chooses '
 +'this district for, which is a question about HILL and about suit, not about this rule. '
 +'(tools/geography.mjs holds the other end of it: the hillside class\'s 144 m relief, 26.4 m at the median.)')

if(fail.length){
 console.log('')
 for(const f of fail)console.log('  - '+f+'\n')
 assert.fail(fail.length+' heights problem(s), first: '+fail[0].split(/(?<=\.)\s/)[0])
}
console.log('heights: OK - '+blocks+' blocks, '+built+' domes, worst street step '+fx(worstStep.g*100,2)+'%')
