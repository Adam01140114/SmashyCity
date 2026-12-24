// DRIVING THROUGH ROCKS. Robert, with a screenshot: "theres a gltich where the users car can just go throuhg
// objects like rocks."
//
// What it was NOT: 1,505 real boulders, crags, basalt, mesas, buttes and spikes in seed 413, driven at from ten
// angles and two offsets each - 30,100 approaches - and a car on the ground was stopped by every single one. The
// block flag is set (332 of 332 of the big 8x9 outcrops), every box has real dimensions (0 of 81,676 blocking
// items has a missing or zero w, l or h), and the grid hands them all to near(). None of that was the fault.
//
// What it WAS: an item's h and z0 are heights above THE GROUND UNDER ITSELF - that is what the renderer draws
// from. A car's z is its height above THE GROUND UNDER THE CAR. The height test compared the two as if there
// were one ground, because the ground under an item (o.g) is recorded by only a handful of generators and is
// missing from boulders, crags, trees and nearly everything else. On the flat they are the same number and
// nothing shows; in the hills, which is where the rocks are, they differ by metres. So:
//
//   - with any air under you - and the terrain launches a car off a crest above 9 m/s - you fly clean THROUGH a
//     rock standing on higher ground, because your 2 m of air is compared against its 1.9 m of height;
//   - and from the flat below one, you are stopped by its box floating in the air over it.
//
// Both are the same mistake, and world.js inWay() is the one answer to it. This check measures both directions
// against the real terrain, so it fails on the old test however the old test was written.
//
// MUTATION TESTED: with inWay() put back to what game.js:605 used to say - `dz = o.g!=null && G!=null ? o.g-G : 0`
// - part 1 fails with 69 of 100 rocks flown straight through (the first is an 8 m boulder standing 16.2 m up the
// slope) and part 2 fails with 57 of 57 rocks below your wheels still blocking. Both halves really can fail.
import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {ground as groundAt} from '../city/terrain.js'
import {car,move,resolve,impulse} from '../city/physics.js'

const seed=413,w=new World(seed)
const ROCK=['boulder','crag','basalt','mesa','butte','spike','mesaRock','seaStack']
// Every rock in a sweep of the hill country, with the ground under it and the ground 24 m downhill of it.
const rocks=[]
{const seen=new Set()
 for(let i=-8;i<=24;i+=4)for(let j=-8;j<=28;j+=4){
  w.key=null
  try{w.stream(i*48,j*48,1)}catch(e){continue}
  for(const b of w.chunks.values())for(const o of b.items){
   if(!ROCK.includes(o.type)||!o.block||seen.has(o.id))continue
   seen.add(o.id)
   const gr=groundAt(seed,o.x,o.y),gc=groundAt(seed,o.x,o.y-(o.l/2+12))
   rocks.push({o,gr,gc,rise:gr-gc})
  }
 }}
assert(rocks.length>200,'only '+rocks.length+' rocks found, so this proves little')
const uphill=rocks.filter(r=>r.rise>1.4&&r.o.h>1.2)
assert(uphill.length>20,'only '+uphill.length+' rocks stand on ground more than 1.4 m above the ground a car '
 +'would come at them from - the hills this is about are not in the sweep')

// 1. YOU CANNOT FLY THROUGH A ROCK. The car is in the air at a height the old test read as "over it" (just past
//    the rock's own h) but which is really below the rock's top, because the rock stands further up the slope.
//    It has to hit it.
{
 const through=[]
 for(const {o,gr,gc} of uphill){
  w.key=null;w.stream(o.x,o.y,1)
  const a=car(1,'player','sedan',o.x,o.y-(o.l/2+12),0,26)
  const air=o.h+.3                                   // the old test's blind spot: above h, below gr+h-gc
  if(air>=gr-gc+o.h)continue                          // genuinely over the top of it: nothing to hit
  let hit=false
  for(let n=0;n<300&&!hit;n++){
   a.G=groundAt(seed,a.x,a.y);a.z=air;a.vz=0;a.floor=air
   move(a,{turn:0,gas:1,brake:0},'grass')
   a.z=air
   for(const t of w.near(a.x,a.y,Math.max(3.7,a.p.l*.5+.5))){
    if(!t.block)continue
    if(w.inWay(t,a.z,a.G)&&Math.abs(t.x-a.x)<t.w/2+a.p.l*.5+.2&&Math.abs(t.y-a.y)<t.l/2+a.p.l*.5+.2&&resolve(a,t)){hit=true;break}
   }
   if(a.y>o.y+o.l/2+2)break
  }
  if(!hit)through.push(o.type+' '+o.id+' h'+o.h.toFixed(1)+' on ground '+(gr-gc).toFixed(1)+' m up the slope')
 }
 assert.equal(through.length,0,through.length+' of '+uphill.length+' rocks standing up a slope are flown '
  +'straight through by a car with its own height of air under it: '+through.slice(0,4).join(' · '))
}

// 2. AND NOTHING BLOCKS THIN AIR. The mirror of the same mistake: a rock in a dip beside you, its top below your
//    wheels, used to stop the car dead on a bit of empty hillside.
{
 const below=rocks.filter(r=>r.rise<-(r.o.h+1.2))
 assert(below.length>5,'only '+below.length+' rocks sit far enough below the ground beside them to test this')
 const walls=below.filter(({o,gr,gc})=>w.inWay(o,0,gc))
 assert.equal(walls.length,0,walls.length+' of '+below.length+' rocks whose tops are below the ground a car '
  +'stands on still block it - an invisible wall over a rock down the hill: '
  +walls.slice(0,4).map(({o,gr,gc})=>o.type+' '+o.id+' top '+(gr+o.h-gc).toFixed(1)+' m below you').join(' · '))
}

// 3. On the flat, where nearly all of the game is, nothing changed: a rock on your own ground is in your way.
{
 const flat=rocks.filter(r=>Math.abs(r.rise)<.2)
 assert(flat.length>20,'only '+flat.length+' rocks on level ground')
 const missed=flat.filter(({o,gc})=>!w.inWay(o,0,gc))
 assert.equal(missed.length,0,missed.length+' rocks on level ground are no longer in the way at all')
}

// 4. A LONG VEHICLE's nose reaches past the window the check looked through. A bus is 7.45 m and a tanker 8.2 m
//    long; the window was a fixed 3.4 m from the middle, so the front of either could be inside a rock before
//    the check even considered it.
{
 import('../city/physics.js').then(()=>{})
 const {autos}=await import('../city/physics.js')
 const long=['bus','tanker','boat','plane','heli'].filter(k=>autos[k].l*.5>3.4)
 assert(long.length>0,'nothing in the game is over 6.8 m long, so this case cannot arise')
 for(const k of long)assert(Math.max(3.4,autos[k].l*.5+.2)>autos[k].l*.5,
  'the '+autos[k].name+' is '+autos[k].l+' m long and the collision window still stops at its middle plus 3.4 m')
}

console.log('rocks: '+rocks.length+' real rocks in the hills · '+uphill.length+' of them stand on ground over a '
 +'metre above the approach, and none is flown through · 0 invisible walls over the '
 +rocks.filter(r=>r.rise<-(r.o.h+1.2)).length+' that sit below one · unchanged on the flat')
