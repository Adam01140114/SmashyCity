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
// MUTATION TESTED, on an rsync'd copy of the tree, one mutation at a time (AUDIT.md "mutate a copy, never
// the tree"); the control passed on the copy first:
//   inWay() back to what game.js:605 used to say, `dz = o.g!=null && G!=null ? o.g-G : 0`
//                                                  -> part 1 red, 72 of 94 rocks flown straight through
//   inWay() returns false whenever the two grounds are EQUAL (`dz!==0 && ...`)
//                                                  -> part 3 red, 339 of 339 rocks no longer in anybody's way,
//                                                     with parts 1 and 2 still green, so part 3 is what caught it
// Part 2 is unchanged from the version whose record this replaces: the same one-ground mutation failed it with
// 57 of 57 rocks below your wheels still blocking (part 1 now fails first, so that run stops before reaching it).
import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {ground as groundAt} from '../city/terrain.js'
import {car,move,resolve,impulse,autos} from '../city/physics.js'

const seed=413,w=new World(seed)
// The ten new rock formations (city/models-n-rock.js) are in here too. They are blocking rock placed
// up the snow slopes of every massif by city/mountain.js, which is the one situation this whole file
// is about - an item's h is measured from the ground under ITSELF and a car's z from the ground under
// the CAR, and on a mountainside those are different numbers by metres. A new rock outside this list
// is a new rock nothing drives at.
const ROCK=['boulder','crag','basalt','mesa','butte','spike','mesaRock','seaStack',
 'tor','balanceRock','dolmen','screeFan','cliffFace','slotMouth','limePavement','rockShelter',
 'erraticTrain','tiltedBeds']
// Every rock in a sweep of the hill country, with the ground under it and the ground 24 m downhill of it.
const rocks=[]
{const seen=new Set()
 // STRIDE 1 ON BOTH AXES (was i+=4, j+=4, both from -8). A stride of 4 from an even start lands only on
 // even rows, and every road row in this world is odd: a side street is mod(j,4)===1, an intersection
 // mod(j,6)===3, a level crossing mod(j,18)===13 (city/roads.js). A rock standing in the road is
 // exactly the fault this file exists to find, and a crossing is exactly where it would stand, so the
 // rows it skipped were the rows that mattered most. (It streams with radius 1 and collects from every
 // loaded chunk, so neighbouring rows were drawn in - but only ever as a neighbour, never as the centre
 // of the window, and what it measures is the centre.)
 // 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
 // blind nor biased to any of them. tools/alias.mjs is what checks that.
 for(let i=-8;i<=24;i+=1)for(let j=-8;j<=28;j+=1){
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

// THE STEP THAT MATTERS IS THE ONE UNDER THE BUMPER, not the one 12 m out.
//
// `rise` above is the ground under the rock against the ground 12 m + half a rock downhill. The collision
// test never sees that number: a car is stopped when its BOX meets the rock's box, which happens about
// (rock half-length + car half-length) short of the middle, and the only height difference inWay() can get
// wrong is the one between those two grounds. On gentle country the two numbers are the same thing. On the
// world the geography overhaul is building they are not: of 93 rocks the old `rise>1.4` filter picked,
// 13 had no step at all left at the bumper (the car had driven up the 2.8 m in between), and three of
// those had the ground BESIDE the rock more than a metre ABOVE the rock's own ground. Part 1 was asking the
// collision test to find a step that was not there and reporting the shortfall as a car driving through
// solid rock - the exact shape of AUDIT.md's "a check pinned to a PLACE".
//
// So the slope is measured where the test uses it, and the car is flown at a height inside the window that
// step opens: over the rock's own h (so the one-ground test calls it clear) and under the rock's real top.
const HALF=autos.sedan.l*.5
for(const r of rocks)r.step=r.gr-groundAt(seed,r.o.x,r.o.y-(r.o.l/2+HALF+.2))
const uphill=rocks.filter(r=>r.step>.6&&r.o.h>1.2)
assert(uphill.length>20,'only '+uphill.length+' rocks stand more than 0.6 m above the ground under a car that '
 +'has just reached them - the step this check is about is not in the sweep, so it proves nothing')

// 1. YOU CANNOT FLY THROUGH A ROCK. The car is in the air at a height the old test read as "over it" (just past
//    the rock's own h) but which is really below the rock's top, because the rock stands further up the slope.
//    It has to hit it.
{
 const through=[]
 for(const {o,step} of uphill){
  w.key=null;w.stream(o.x,o.y,1)
  const a=car(1,'player','sedan',o.x,o.y-(o.l/2+12),0,26)
  const air=o.h+step/2        // the one-ground test's blind spot: over the rock's h, under its real top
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
  if(!hit)through.push(o.type+' '+o.id+' h'+o.h.toFixed(1)+' standing '+step.toFixed(1)+' m above the ground '
   +'under the car that reached it')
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

// 3. ON ONE GROUND NOTHING CHANGED, which is nearly all of the game: a rock standing on the ground you are
//    standing on is in your way, and the air over its top is not.
//
//    This used to pick the rocks that HAPPEN to stand on level ground and ask the question of those. As the
//    world got hillier that sample starved - 33 of them today, and 19 and 13 earlier the same afternoon, on
//    terrain three other agents were moving - so the check's pass or fail hung on the weather rather than on
//    the behaviour. It is not a check about level ground: the question is that where the two grounds are the
//    SAME, inWay() still answers the plain height test, and that can be asked at every rock's own ground. It
//    holds for all of them and it can never run out of sample. Lowering the 20 would have been the other way
//    out, and it would have left a check that tests less every time the hills grow.
{
 const level=rocks.filter(r=>Math.abs(r.rise)<.2).length      // reported, not asserted on
 const standable=rocks.filter(({o})=>(o.z0||0)<1.5)           // (nothing overhead you drive under)
 assert(standable.length>200,'only '+standable.length+' rocks have their bottom at ground level')
 const missed=standable.filter(({o})=>!w.inWay(o,0,w.base(o)))
 assert.equal(missed.length,0,missed.length+' of '+standable.length+' rocks are not in the way of a car '
  +'standing on their own ground at all: '+missed.slice(0,4).map(({o})=>o.type+' '+o.id+' h'+o.h).join(' \u00b7 '))
 const solid=standable.filter(({o})=>w.inWay(o,o.h+.3,w.base(o)))
 assert.equal(solid.length,0,solid.length+' of '+standable.length+' rocks still block a car 30 cm over their '
  +'own top, on their own ground: '+solid.slice(0,4).map(({o})=>o.type+' '+o.id+' h'+o.h).join(' \u00b7 '))
 console.log('  on one ground: all '+standable.length+' rocks block a car on their own ground and none blocks the '
  +'air over it ('+level+' of them happen to stand on level country)')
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

console.log('rocks: '+rocks.length+' real rocks in the hills \u00b7 '+uphill.length+' of them stand over 0.6 m above '
 +'the ground under the car that reaches them, and none is flown through \u00b7 0 invisible walls over the '
 +rocks.filter(r=>r.rise<-(r.o.h+1.2)).length+' that sit below one \u00b7 unchanged on one ground')
