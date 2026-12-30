// THE GOATS ARE REALLY ON THE WALL, AND THE GEESE ARE REALLY ON THE BANK.
//
// city/fauna-farmyard.js makes two claims that no other check in this repository can test.
// tools/faunasplit.mjs asks whether a claim draws boxes SOMEWHERE - which it has to, because that is
// the failure the fauna chain was split to catch - but it drives the painters with G:()=>0, a world
// where the ground is flat and nothing is standing on anything. Under that, a goat placed half a
// metre above the capstones of a wall, or a line of geese waddling down the middle of a canal, draws
// exactly as many boxes as one that is right.
//
// So this runs the real painter over the real world with the real ground function, and measures:
//
//  1. A GOAT ON A WALL HAS ITS FEET ON THE STONES. For every goat chunk that has a dry stone wall,
//     some goat's lowest box must sit within TOLERANCE of that wall's drawn top, inside its footprint.
//     This is the number the COPE constant in fauna-farmyard.js stands on: drawnTop() from models.js
//     reports 1.53 m for every drystone in the game because it is a bounding height for the whole
//     6 m run, and a goat placed on THAT floats 0.6 m over a level wall. Nothing else would notice.
//  2. NO GOOSE IS STANDING IN THE CANAL. The channel table in hydrology.js says which strip of the
//     chunk is water; not one goose may be in it.
//  3. THE GEESE REACT TO A CAR. With s.hitNear false and true at the same instant the drawing must
//     differ - that is the one thing that makes them geese and not scenery, and it is a single
//     `if(alarm)` away from being silently gone.
//  4. BOTH ARE A FUNCTION OF n AND g.t ONLY. The same chunk at the same clock draws byte-identical
//     boxes twice running, and a different clock draws different ones - no Math.random(), and not a
//     lawn ornament either.
//  5. THEY FALL OVER. A car driven through the herd topples it, which is the thing this game must
//     never fail to do to an animal.
import assert from 'node:assert/strict'
import {World,B} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {CH} from '../city/hydrology.js'
import {mix} from '../city/region.js'
import {fauna} from '../city/fauna.js'
import {knocked} from '../city/happenings.js'
import {prepare} from '../city/reactions.js'

const SEED=413, R=30
const TOLERANCE=.05            // how far a goat's feet may be off the stones, in metres
// (measured: 4.0 cm, which is the deliberate offset every animal in city/fauna-*.js stands its legs
//  at so a hoof is not coplanar with the thing under it. 5 cm leaves that and nothing else.)

const rig=(hitNear=false,t=7.3)=>{
 const boxes=[]
 const s={box:(x,y,z,w,l,h,c)=>boxes.push({x,y,z,w,l,h,c}),hitNear,threats:[],struck:null}
 // THE REAL WORLD, NOT NO WORLD AT ALL. This was `{t,seed,night,cards,players}` with no `world` on
 // it, and the chain hands g straight to every painter: fauna-water.js's swanAt asks
 // g.world.surface(a,v) before it draws a swan, so on main this file did not fail an assertion, it
 // CRASHED - "Cannot read properties of undefined (reading 'surface')" - the moment the wetland and
 // water animals landed. The same mistake as the flat ground this file was written to get away from,
 // one level up: a check that drives the painters with a world that does not exist. city/streets.js
 // paints with the real World, so this does too.
 const g={t,seed:SEED,night:0,cards:new Set(),players:[{}],world:w}
 return {s,g,boxes}
}
const paint=(w,b,i,j,hitNear=false,t=7.3,s0=null,g0=null)=>{
 const r=rig(hitNear,t)
 const s=s0||r.s, g=g0||r.g
 const boxes=s0?s0.__boxes:r.boxes
 const got=fauna({s,g,b,n:mix(SEED,i,j),G:ground,t:g.t,x:b.x+24,y:b.y,
  plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
 return {got,boxes}
}

const w=new World(SEED)
const goatChunks=[],gooseChunks=[]
let chunks=0
for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B)
 if(!b)continue
 chunks++
 const {got}=paint(w,b,i,j)
 if(got==='goats')goatChunks.push({b,i,j})
 else if(got==='geese')gooseChunks.push({b,i,j})
}
assert(chunks>1500,'only '+chunks+' chunks streamed - the sweep found nothing to look at')
assert(goatChunks.length>8,'only '+goatChunks.length+' goat chunks in seed '+SEED)
assert(gooseChunks.length>4,'only '+gooseChunks.length+' goose chunks in seed '+SEED)

// 1. THE GOAT ON THE WALL
let withWall=0,standing=0,worst=0,boxTotal=0
const colours=new Set()
for(const {b,i,j} of goatChunks){
 const {boxes}=paint(w,b,i,j)
 assert(boxes.length,'a goat chunk drew nothing')
 boxTotal+=boxes.length
 for(const k of boxes)colours.add(k.c)
 const walls=(b.items||[]).filter(o=>o.type==='drystone'&&!o.gone&&o.l>o.w)
 if(!walls.length)continue
 withWall++
 // HOW CLOSE THE GOAT COMES TO THE STONES, SIGNED, over the wall's own centre line.
 //
 // Not "the lowest box", which is what this asked first and which measured the BEARD: a goat's beard
 // hangs below its chin, so on a wall falling 1.06 m over six metres the beard is the lowest thing in
 // world z while the hooves are the things actually on the stones - three chunks failed at 9 cm, all
 // of them steep, and the goat was standing perfectly. What has to be true is that SOMETHING rests on
 // the capstones and NOTHING goes through them, which is the smallest signed clearance over every box
 // measured against the top at that box's own place along the run.
 //
 // 20 cm either side of the centre line, and that number is measured rather than generous: a goat
 // standing on the wall puts its hooves within 17 cm of it, the one reared against the face plants its
 // forefeet at 23 cm and out, and a grazing one is two metres away. Nothing but the goat that is
 // supposed to be up there can answer.
 let best=Infinity
 for(const o of walls){
  const rise=o.rise||0
  for(const k of boxes){
   if(Math.abs(k.x-o.x)>.2)continue
   if(Math.abs(k.y-o.y)>o.l/2)continue
   const d=k.z-(o.g+rise*((k.y-o.y)/o.l)+.92)
   if(d<best)best=d
  }
 }
 assert(best>=-.02,b.id+': part of a goat is '+(-best*100).toFixed(1)+' cm INSIDE the wall it is '
  +'standing on')
 if(best<=TOLERANCE){standing++;if(best>worst)worst=best}
}
assert(withWall>5,'only '+withWall+' goat chunks have a dry stone wall in them - the wall case is untested')
assert(standing===withWall,standing+' of '+withWall+' goat chunks with a wall have a goat standing on it. '
 +'A goat drawn above or below the capstones floats or sinks, and no other check in this repository '
 +'looks at the ground an animal is on.')

// 2. NO GOOSE IN THE WATER
let gooseBoxes=0
for(const {b,i,j} of gooseChunks){
 const {boxes}=paint(w,b,i,j)
 assert(boxes.length,'a goose chunk drew nothing')
 gooseBoxes+=boxes.length
 for(const k of boxes)colours.add(k.c)
 const ch=CH[b.zone]
 if(!ch)continue
 for(const k of boxes){
  const u=k.x-b.x,v=k.y-b.y
  const q=ch.axis==='u'?u:v
  assert(q<=ch.band[0]||q>=ch.band[1],'a goose is standing in the '+b.zone+' channel at '
   +ch.axis+'='+q.toFixed(1)+', inside its water band '+ch.band.join('..'))
 }
}

// 3. THEY REACT TO A CAR
{
 let differ=0
 for(const {b,i,j} of gooseChunks){
  const calm=paint(w,b,i,j,false).boxes
  const alarmed=paint(w,b,i,j,true).boxes
  if(JSON.stringify(calm)!==JSON.stringify(alarmed))differ++
  assert(alarmed.length>calm.length,'the geese in '+b.id+' drew '+alarmed.length+' boxes with a car '
   +'within 80 m and '+calm.length+' without - the wings never come out, so nothing about them is '
   +'a reaction')
 }
 assert(differ===gooseChunks.length,'only '+differ+' of '+gooseChunks.length
  +' goose chunks draw differently when a car is near')
 // and the goats do NOT - they are the half of this that ignores you, same as the sheep
 const g0=goatChunks[0]
 assert(JSON.stringify(paint(w,g0.b,g0.i,g0.j,false).boxes)===JSON.stringify(paint(w,g0.b,g0.i,g0.j,true).boxes),
  'the goats change when a car is near: they are meant to be the indifferent half of the farmyard')
}

// 4. A FUNCTION OF n AND g.t, AND NOTHING ELSE
for(const set of [goatChunks,gooseChunks])for(const {b,i,j} of set.slice(0,6)){
 const a=paint(w,b,i,j,false,7.3).boxes, c=paint(w,b,i,j,false,7.3).boxes
 assert.deepEqual(a,c,b.id+' draws differently twice at the same clock - something in it is random, '
  +'and it will change every time the chunk streams back in')
 const later=paint(w,b,i,j,false,11.9).boxes
 assert(JSON.stringify(a)!==JSON.stringify(later),b.id+' draws identically at t=7.3 and t=11.9 - it is '
  +'a lawn ornament, not an animal')
}

// 5. THEY FALL OVER
//
// AT THE SAME CLOCK, with and without a car, and that is the whole of why this version works. The
// first one compared the drawing half a second after a car went through with the drawing before it
// did, and counted boxes that had moved in z - which PASSED with knocked() taken out of both animals
// altogether, because a goat lifts its head out of the grass on its own and that is 60 cm of box
// moving in z with no car anywhere. A test for a reaction has to hold everything else still.
// AND THE STRIKE HAS TO HAVE AN AGE, which is what this measurement was missing and what made it
// report the geese as dead when they were not.
//
// reactions.js struck() records a knock-down at `at:g.t` and reactions.js works the whole topple out
// of `age=g.t-k.at`: at age 0 the tilt is 0, the slide is 1-exp(0)=0 and the hop is sin(0)=0, so
// every box of a freshly struck animal is drawn EXACTLY where it was. That is correct - an animal
// hit this instant has not fallen over yet - and it means a check that registers the strike and
// measures the same frame is measuring a topple that is mathematically zero.
//
// It passed anyway, for the one animal that moves for another reason: with the car on it the GOATS
// step aside (reactions.js alarm), which is 0.98 m of box movement with no knock-down involved at
// all, so the goats sailed through on their dodge - the very failure mode the note above says this
// was rewritten to stop. The geese dodge by `alarm`, which s.hitNear already has true on both sides,
// so their only car-dependent movement is the topple, and the topple was 0.000 m. The check then
// said the geese "are not wired to knocked()". They are, and they always were: measured over every
// one of the 112 car positions on Canal town -11,24, give the strike 0.2 s and a goose is thrown
// 3.993 m against a goat's 3.991 m; give it 0.4 s and it is 5.975 m against 5.973 m. Identical.
//
// So the strike is registered LEAD seconds before the frame that is measured, and both frames are
// still painted at the same clock T - which is the whole point of the note above and is kept: the
// goat lifting its head out of the grass is at the same place in its cycle on both sides and cancels.
// The floor is 2 m rather than 25 cm because 0.98 m of that is a goat side-stepping, and a check for
// a knock-down that a dodge can satisfy is not a check for a knock-down.
const LEAD=.4
{
 const fell=(set,name)=>{
  const {b,i,j}=set[0], T=7.8
  // hitNear TRUE on both sides: the geese put their wings out at a car 80 m away, which is a change in
  // the drawing that has nothing to do with being hit, and leaving it on only one side of the
  // comparison made this pass with knocked() deleted from both animals.
  const still=paint(w,b,i,j,true,T).boxes
  assert(still.length,name+' drew nothing to drive at')
  let worst=0
  for(let q=0;q<still.length;q+=7){
   const cx=still[q].x, cy=still[q].y
   const boxes=[]
   const s={box:(x,y,z,W,l,h,c)=>boxes.push({x,y,z,w:W,l,h,c}),hitNear:true,threats:[],focus:{x:cx,y:cy}}
   // `world` was `{clear:()=>true}` - a stub that answered one question and threw on every other,
   // including the surface() the water animals ask. The real World has both clear() and surface(),
   // and it answers them about the world the game is actually in.
   const g={t:T-LEAD,seed:SEED,night:0,cards:new Set(),players:[{}],life:{},emit(){},
    world:w,cars:[{x:cx,y:cy,vx:0,vy:22,a:0,p:{w:2.14,l:4.49},z:0,hp:100}]}
   // the car arrives, and this frame is thrown away: painting it is what REGISTERS the knock-down,
   // because struck() only records one when the painter asks knocked() about an animal under the car
   prepare(s,g,s.focus)
   fauna({s,g,b,n:mix(SEED,i,j),G:ground,t:g.t,x:b.x+24,y:b.y,
    plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
   // and now the frame that is measured, LEAD seconds later - the same clock T as `still`, with a
   // knock-down that is LEAD seconds old and has had time to happen
   boxes.length=0
   g.t=T;prepare(s,g,s.focus)
   fauna({s,g,b,n:mix(SEED,i,j),G:ground,t:g.t,x:b.x+24,y:b.y,
    plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
   // BOX FOR BOX IN THE ORDER THEY WERE DRAWN, not by nearest neighbour. The painter emits the same
   // boxes in the same order whatever has happened to the animals, so boxes[k] IS still[k] and the
   // distance between them is exactly how far that box was thrown. Pairing by "nearest box of the
   // same colour within 3 m" instead reported 2.04 m of movement with knocked() deleted, because four
   // goats a few metres apart are full of identically coloured boxes and it paired them with each
   // other - a measurement that could not tell an animal being knocked over from there being two of them.
   assert(boxes.length===still.length,name+' drew '+boxes.length+' boxes with a car on them and '
    +still.length+' without, so they cannot be compared box for box')
   for(let k=0;k<boxes.length;k++){
    const d=Math.hypot(boxes[k].x-still[k].x,boxes[k].y-still[k].y,boxes[k].z-still[k].z)
    if(d>worst)worst=d
   }
  }
  assert(worst>2,name+' were driven through at 22 m/s and '+LEAD.toFixed(1)+' s later the furthest '
   +'anything had moved was '+(worst*100).toFixed(1)+' cm. A knocked-over animal is thrown about six '
   +'metres, and under two is a side-step at most: they are not wired to knocked(), so a car goes '
   +'straight through them and nothing happens - which is the one thing this game must never do to '
   +'an animal.')
  return worst
 }
 const a=fell(goatChunks,'the goats'), c=fell(gooseChunks,'the geese')
 console.log('farmyard: driven through, a goat is thrown '+a.toFixed(2)+' m and a goose '+c.toFixed(2)+' m')
}

console.log('          '+goatChunks.length+' goat chunks and '+gooseChunks.length+' goose chunks in '
 +chunks+' of seed '+SEED)
console.log('          '+standing+' of '+withWall+' walled goat chunks have a goat on the capstones, '
 +'worst clearance '+(worst*100).toFixed(1)+' cm (tolerance '+(TOLERANCE*100)+' cm)')
console.log('          '+(boxTotal/goatChunks.length).toFixed(1)+' boxes a goat chunk, '
 +(gooseBoxes/gooseChunks.length).toFixed(1)+' a goose chunk, '+colours.size+' colours between them')
