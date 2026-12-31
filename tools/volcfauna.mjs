// THE TWO ANIMALS IN VOLCANO COUNTRY, AND THE GROUND UNDER THEM.
//
// city/fauna-volcanic.js puts a vulture and a lava lizard in the five volcanic zones, which until it
// landed had nothing alive in them at all. The two things that can go silently wrong there are not
// the things that go wrong with a deer:
//
//  1. THE LIZARD IS STANDING IN MOLTEN ROCK. There are three separate lots of lava in this country -
//     the 17 m flow down the middle of a Lava river chunk (city/lavabank.js), the pool at the middle
//     of a Lava fields chunk with `pond` set (city/ground.js), and nothing else - and an animal is
//     not a prop: it MOVES after it has been placed. The painter checks its basking spot; this check
//     asks city/world.js surface() about every corner of every box it actually drew, across a whole
//     beat of the scurry, which is a different question and the only one that matters. A pin that is
//     clear says nothing about a box that moves 90 cm (city/models-volcanic.js paid a session for
//     that lesson about an 8 m lava tube).
//  2. THE VULTURE IS INSIDE THE VOLCANO. The cone in a Volcano chunk is 26 m tall and a bird on a
//     fixed 30 m ceiling circling at 16 m radius turns straight through its summit. The altitude is
//     measured off the chunk's own items; this asks whether the measurement held.
//
// It also asks the two behavioural questions, because a silhouette that does not do its one thing is
// a lawn ornament: a vulture TEETERS and never flaps, and a lizard is dead still until a car is near
// and then scuttles.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B,VOLCS,biomeAt} from '../city/world.js'
import {mix} from '../city/region.js'
import {fauna} from '../city/fauna.js'
import {knocked} from '../city/happenings.js'
import {ground as terrain} from '../city/terrain.js'

const SEED=413
const src=await readFile(new URL('../city/fauna-volcanic.js',import.meta.url),'utf8')

// NOTHING RANDOM. An animal built off the global generator changes every time its chunk streams back
// in, which you see as a herd teleporting when you turn round. The comments are stripped first: this
// check read its OWN quotation of the forbidden call out of a comment in the file and failed on it,
// which is a check measuring prose rather than code.
const code=src.split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n')
assert(!/Math\s*\.\s*random/.test(code),'city/fauna-volcanic.js calls the global random generator, so '
 +'its animals move every time the chunk streams back in')

// A painter, a game and a chunk, the way city/happenings.js eventArt() hands them over.
const rig=(w,b,t,near)=>{
 const boxes=[]
 const s={box:(x,y,z,ww,l,h,c,yaw=0)=>boxes.push({x,y,z,w:ww,l,h,c,yaw}),hitNear:near,threats:[]}
 const g={t,seed:SEED,night:0,cards:new Set(),players:[{}],world:w}
 const n=mix(SEED,b.i,b.j)
 const got=fauna({s,g,b,n,G:terrain,t,x:b.x+24,y:b.y,
  plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
 return {got,boxes}
}
// the four corners of a box's footprint, in its own yawed frame
const corners=k=>{
 const c=Math.cos(k.yaw||0),si=Math.sin(k.yaw||0),out=[]
 for(const dx of [-k.w/2,k.w/2])for(const dy of [-k.l/2,k.l/2])
  out.push([k.x+dx*c-dy*si, k.y+dx*si+dy*c])
 return out
}

// THE SWEEP. Wide enough to find volcano country in quantity - it is 1 biome in 22 - and prefiltered
// by region so the cost is in the chunks that can possibly matter.
const w=new World(SEED)
const vultureChunks=[],lizardChunks=[]
let volc=0
for(let j=-120;j<=120;j++)for(let i=-120;i<=120;i++){
 if(biomeAt(SEED,i,j)!=='volcano')continue
 w.stream(i*B,j*B,0)
 const b=w.at(i*B,j*B)
 if(!b||!VOLCS.includes(b.zone))continue
 volc++
 const {got}=rig(w,b,7.3,false)
 if(got==='vulture')vultureChunks.push(b)
 else if(got==='lavaLizard')lizardChunks.push(b)
}
assert(volc>200,'only '+volc+' volcanic chunks in the sweep - this check is measuring almost nothing')
assert(vultureChunks.length>20,'only '+vultureChunks.length+' chunks of '+volc+' got vultures')
assert(lizardChunks.length>20,'only '+lizardChunks.length+' chunks of '+volc+' got lizards')
// and not EVERYWHERE: volcano land is meant to feel hostile, so if every chunk is busy the point of
// the zone has gone
assert(vultureChunks.length+lizardChunks.length<volc*.62,
 (vultureChunks.length+lizardChunks.length)+' of '+volc+' volcanic chunks have an animal in them, '
 +'which is not a hostile place any more')

// 1. NO LIZARD IN THE LAVA, AND NONE IN THE ROAD - over a whole beat of the scurry, with a car near
//    it so it is actually running, and asked of world.surface() rather than of the painter's own
//    idea of where the lava is.
let feet=0,inLava=0,onRoad=0,worst=1e9
const lavaHits=[]
for(const b of lizardChunks){
 for(let k=0;k<24;k++){
  const t=3+k*.19                                    // 24 samples across more than one full beat
  const {boxes}=rig(w,b,t,true)
  assert(boxes.length,'a lizard chunk drew nothing at t='+t)
  for(const box of boxes){
   // only what is on the ground: everything a lizard draws is, but the test says so rather than
   // assuming it, because this same loop would otherwise be wrong the day one of them climbs
   const gz=terrain(SEED,box.x,box.y)
   assert(box.z-gz<2.2,'a lizard box is '+(box.z-gz).toFixed(1)+' m off the ground')
   for(const [cx,cy] of corners(box)){
    feet++
    const srf=w.surface(cx,cy)
    if(srf==='lava'){inLava++;lavaHits.push(b.zone+' at '+cx.toFixed(1)+','+cy.toFixed(1))}
    if(srf==='road'||srf==='bridge')onRoad++
    // and how close it ever got to the flow, for the record
    if(b.zone==='Lava river'){
     const u=cx-b.x
     worst=Math.min(worst,u<24?15-u:u-33)
    }
   }
  }
 }
}
assert.equal(inLava,0,inLava+' lizard box corners of '+feet+' are standing in molten rock: '
 +lavaHits.slice(0,4).join('; '))
assert.equal(onRoad,0,onRoad+' lizard box corners of '+feet+' are standing in a carriageway')

// 2. AND IT ACTUALLY SCURRIES - and only when something is near. A lizard that runs all the time is
//    not startled, and one that never runs is a pebble.
{
 const b=lizardChunks[0]
 const trail=t=>rig(w,b,t,true).boxes[0]
 const still=t=>rig(w,b,t,false).boxes[0]
 let moved=0,fixed=0
 const a=trail(3),a0=still(3)
 for(let k=1;k<30;k++){
  const t=3+k*.13
  moved=Math.max(moved,Math.hypot(trail(t).x-a.x,trail(t).y-a.y))
  fixed=Math.max(fixed,Math.hypot(still(t).x-a0.x,still(t).y-a0.y))
 }
 assert(moved>.5,'with a car inside 80 m the lizard moved '+moved.toFixed(2)+' m, which is not a scurry')
 assert(moved<1.6,'the lizard ran '+moved.toFixed(2)+' m, further than the clearance it was measured for')
 assert(fixed<.001,'with nothing near, the lizard still wandered '+fixed.toFixed(3)+' m - it is '
  +'supposed to be basking')
 // the press-up: with nothing near it does not travel, but its front end still lifts
 let lift=0
 for(let k=0;k<40;k++){const bs=rig(w,b,3+k*.1,false).boxes;lift=Math.max(lift,bs[1].z-bs[0].z)}
 assert(lift>.03,'the basking lizard never does a press-up (max lift '+lift.toFixed(3)+' m), so it is '
  +'a painted stone')
 // and the tail, which is half of what you see of one
 const bs=rig(w,b,3,false).boxes
 const body=bs[0],tail=bs.find(k=>k.l>body.l*.9&&k.w<body.w*.6)
 assert(tail,'no box is long and thin enough to read as a tail; a lizard without one is a pebble')
}

// 2b. AND IT POINTS THE WAY IT IS FACING. The three wrappers a fauna painter is handed - `plain`,
//     and the put that knocked() returns - are SEVEN-argument wrappers round s.box, so the yaw is
//     silently dropped; city/happenings.js line 276. Every animal in the game before these two was
//     drawn square to the world and never noticed. An animal built on a bearing, drawn through one
//     of those wrappers, comes out with its OFFSETS turned and its BOXES square - a lizard facing
//     across the chunk with its tail out of its flank, and a vulture flying sideways.
//
//     So this asks the invariant rather than the implementation: the box that is the animal's body
//     must be yawed to the line from its tail to its head. It is the only thing in this file that
//     would have caught that bug, and it caught it.
{
 // WHICH WAY A BOX ACTUALLY LIES. city/streets.js box() puts the world at three.js (x, z, -y) and
 // turns the box about three's Y, so a box's `l` axis ends up pointing along world (sin yaw, -cos yaw)
 // - not (-sin yaw, cos yaw), which is what writing the rotation down from memory gives you and what
 // the first version of this assertion compared against. The test is therefore whether the body box
 // LIES ALONG the line from tail to head, to either end: every box here is symmetric about its own
 // centre, so half a turn is the same box and asserting an exact angle fails on a drawing that is right.
 const along=(yaw,dx,dy)=>{const n=Math.hypot(dx,dy)||1
  return Math.abs(Math.sin(yaw)*dx/n-Math.cos(yaw)*dy/n)}
 // WHICH BOXES ARE THE ANIMAL'S, AND WHICH TWO OF THEM ARE ITS ENDS - FOUND, NEVER NUMBERED.
 //
 // THIS ASSERTION USED TO BE HANDED THREE BOX INDICES PER ANIMAL, AND THE VULTURE'S WERE WRONG FROM THE
 // DAY IT WAS WRITTEN. The lizard draws body, head, tail at 0, 2 and 4 and the bird does not: its head
 // is box 1 and its square tail is box 2, so `look(vultureChunks,0,2,3,...)` read the TAIL as the head
 // and the LEFT WING as the tail. The line between those two is 51 degrees across the body BY
 // CONSTRUCTION - no correct drawing of a bird with wings could ever satisfy it - and the message the
 // check then printed said the opposite of what it had measured: "its boxes are square to the world"
 // about a bird every one of whose boxes was turned to 6.64 rad. Measured on seed 413 in chunk -13,-96,
 // the real head-to-tail line lies 0.0 degrees off the body's own axis.
 //
 // A NUMBERED PART IS THE TRAP AGENTS.MD NAMES FOR THE SPELLING OF AN EXPRESSION. It fails on every
 // drawing that is right, including the one it was written against, and it teaches the next person to
 // stop reading it. What this line has to be TRUE OF is that the animal's own length - the line from the
 // back of it to the front of it - lies along the axis its boxes declare. So the animal is taken to be
 // the boxes that share the first box's yaw and stand within 2.2 m of it (one bird of the three on the
 // thermal, one lizard of the three on the rock), and its head and its tail are simply the two ends of
 // that cloud along the declared axis - whichever way round they come out, since a box is symmetric
 // about its own centre and half a turn is the same box.
 //
 // It still fails on the bug it was written for. With the yaw dropped by a seven-argument wrapper every
 // box reads yaw 0 while its OFFSET is turned, so the two ends along the frame's own axis come out as
 // the head and a WINGTIP - and mutation-tested on the vulture, that is 0.79 (37 degrees), well under
 // the bar. The `turned` count below catches it a second time, because a dropped yaw is a yaw of zero.
 let turned=0,checked=0
 const NEAR=2.2            // a vulture's fingered tip is 1.64 m out from its body, a lizard's tail .74
 const look=(chunks,what)=>{
  for(const b of chunks.slice(0,40)){
   const bs=rig(w,b,6.2,false).boxes
   if(!bs.length)continue
   const yaw=bs[0].yaw||0, a0=bs[0]
   const mine=bs.filter(k=>(k.yaw||0)===yaw&&Math.hypot(k.x-a0.x,k.y-a0.y)<NEAR)
   assert(mine.length>4,what+' put only '+mine.length+' boxes on one bearing within '+NEAR+' m of each '
    +'other, so there is no animal here to ask which way it points')
   // every box of it along the axis its own yaw declares - city/streets.js box() turns about three’s
   // Y, so a box’s `l` axis points along world (sin yaw, -cos yaw)
   const al=k=>Math.sin(yaw)*(k.x-a0.x)-Math.cos(yaw)*(k.y-a0.y)
   const ends=[...mine].sort((p,q)=>al(p)-al(q))
   const tail=ends[0], head=ends[ends.length-1]
   const k=along(yaw,head.x-tail.x,head.y-tail.y)
   checked++
   assert(k>.998,what+' is drawn at yaw '+yaw.toFixed(2)+' and its body box lies '
    +(Math.acos(Math.min(1,k))*180/Math.PI).toFixed(0)+' degrees across the line from its own tail '
    +'to its own head - its boxes are square to the world and only its parts were turned')
   if(Math.abs(yaw)>.3)turned++
  }
 }
 look(lizardChunks,'the lizard')
 look(vultureChunks,'the vulture')
 assert(checked>20,'only '+checked+' animals were asked which way they point')
 assert(turned>8,'only '+turned+' of '+checked+' animals are turned more than 0.3 rad, so this test '
  +'would pass on an animal whose yaw was always zero')
}

// 3. THE VULTURE CLEARS EVERYTHING STANDING IN ITS CHUNK, including a 26 m volcanic cone, all the
//    way round the circle rather than at one moment of it.
let lowest=1e9,cones=0,tested=0
for(const b of vultureChunks){
 const top=(b.items||[]).reduce((m,o)=>Math.max(m,o.gone?0:(o.h||0)),0)
 if(top>20)cones++
 for(let k=0;k<16;k++){
  const t=k*1.9
  const {boxes}=rig(w,b,t,false)
  assert(boxes.length,'a vulture chunk drew nothing at t='+t)
  for(const box of boxes){
   tested++
   const gz=terrain(SEED,box.x,box.y)
   lowest=Math.min(lowest,box.z-box.h/2-gz-top)
   assert(box.z-gz>24,'a vulture is only '+(box.z-gz).toFixed(1)+' m up - it is meant to be a '
    +'silhouette against the sky, not a bird in a tree')
  }
 }
}
assert(cones>0,'no vulture chunk in the sweep holds anything over 20 m tall, so the clearance this '
 +'check is about was never actually exercised')
assert(lowest>4,'the lowest vulture passes '+lowest.toFixed(1)+' m over the tallest thing in its own '
 +'chunk, which is inside it as far as the eye is concerned')

// 4. AND IT TEETERS RATHER THAN FLAPS. One wing up and the other down, rocking either way; a wing
//    that beats is a crow, and a wing that never moves is a paper aeroplane.
{
 const b=vultureChunks[0]
 let hi=-1e9,lo=1e9,fastest=0,prev=null
 for(let k=0;k<160;k++){
  const t=k*.05
  const bs=rig(w,b,t,false).boxes
  // the two fingered wingtips of the first bird: the widest pair either side of its body
  const tip=bs.slice(0,8).filter(x=>Math.abs(x.w-.72)<.001)
  assert.equal(tip.length,2,'the vulture has '+tip.length+' wingtips')
  const d=tip[0].z-tip[1].z
  hi=Math.max(hi,d);lo=Math.min(lo,d)
  if(prev!==null)fastest=Math.max(fastest,Math.abs(d-prev)/.05)
  prev=d
 }
 assert(hi>.6&&lo<-.6,'the wingtips only ever differ by '+lo.toFixed(2)+'..'+hi.toFixed(2)
  +' m - a vulture rocks from one wing to the other, that is the whole of its animation')
 assert(fastest<2.5,'a wingtip is moving at '+fastest.toFixed(1)+' m/s, which is a flap; a vulture '
  +'does not flap')
}

// 5. THE SAME ANIMAL EVERY TIME THE CHUNK COMES BACK. A fresh world, a fresh chunk, the same clock.
{
 const b=lizardChunks[0]
 const a=JSON.stringify(rig(w,b,5.5,true).boxes)
 const w2=new World(SEED);w2.stream(b.i*B,b.j*B,0)
 const c=JSON.stringify(rig(w2,w2.at(b.i*B,b.j*B),5.5,true).boxes)
 assert.equal(a,c,'the same chunk drew a different lizard after it streamed again')
}

const bx=rig(w,vultureChunks[0],4,false).boxes, lb=rig(w,lizardChunks[0],4,false).boxes
console.log('volcfauna: '+volc+' volcanic chunks swept, '+vultureChunks.length+' with vultures, '
 +lizardChunks.length+' with lizards ('+cones+' of the vulture chunks hold something over 20 m)')
console.log('           '+feet+' lizard box corners measured against world.surface() across the scurry: '
 +inLava+' in lava, '+onRoad+' in a carriageway'
 +(worst<1e8?'; nearest approach to the flow '+worst.toFixed(1)+' m':''))
console.log('           '+bx.length+' boxes and '+new Set(bx.map(k=>k.c)).size+' colours a vulture chunk, '
 +lb.length+' boxes and '+new Set(lb.map(k=>k.c)).size+' colours a lizard chunk; lowest vulture clears '
 +'the chunk by '+lowest.toFixed(1)+' m over '+tested+' samples')
