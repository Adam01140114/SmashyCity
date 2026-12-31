// THE HERON AND THE SWAN - city/fauna-water.js.
//
// tools/faunasplit.mjs already asks whether each claim draws anything anywhere. It cannot ask the two
// questions that actually decide whether these birds are worth having, because they are about where
// the boxes land and how they move:
//
//   1. IS IT ON THE WATER. A lake chunk is 48 m square and as much as half of it is beach, dock and
//      car park; the Grand canal is an 18 m channel down the middle of 48; the oasis is a pond of
//      radius 11 in the middle of one desert chunk in nine. Nothing in this repository would notice a
//      heron standing in a car park, and tools/ducks.mjs only ever looks at the ducks' own colours.
//      Measured while this was being written: the swan's wake reaches five metres astern of a bird
//      that is itself afloat, and 394 of 18,724 marks were lying on grass. The bird passed; the wake
//      did not. So every box this file keys on is tested, not just the body.
//   2. DOES THE HERON REALLY STAND STILL - and then really go. Stillness is the entire design of that
//      animal, and it is the one property a check can assert exactly rather than within a tolerance:
//      with no car near, the bird must be at the SAME COORDINATES at every clock time. The moment a
//      car comes within 80 m it must leave the water. A heron that drifts a centimetre is a heron
//      with a walk cycle somebody forgot to delete, and a heron that ignores the car is a decoy.
//
// The colours are repeated here rather than imported, the way tools/ducks.mjs repeats the ducks': this
// check and the painter have to agree about them, and a disagreement shows up as "found no birds",
// which the sample floors below turn into a failure.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {eventArt} from '../city/happenings.js'
import {prepare} from '../city/reactions.js'

const SLATE=0x8e9aa6, COVERT=0x707d8a, PALE=0xe7eae6, DAGGER=0xdcb13c, SHANK=0x3f4751
const DOWN=0xf7f5ef, BILL=0xe5731c, WAKE=0xdcecf0, FADE=0xcae0e8
// the duck, for scale: a swan that is not plainly bigger than one is a duck (happenings.js)
const DUCK=[.46,.78,.3]

// -------- the source, before any of the world is built
{
 const src=await readFile(new URL('../city/fauna-water.js',import.meta.url),'utf8')
 assert(/^\/\/ CLAIMS: heron swan$/m.test(src),'city/fauna-water.js no longer claims the heron and the swan')
 // EVERY BOX GOES THROUGH knocked(). An animal drawn with s.box() straight is one a car drives through
 // and nothing happens, which AGENTS.md calls the one thing this game must never do. Both birds take
 // their put from knocked(), so this file should never touch s.box at all - which is a much stronger
 // thing to assert than "knocked appears somewhere in the file".
 assert(!/\bs\.box\(/.test(src),'city/fauna-water.js draws with s.box() somewhere, so that box is a '
  +'box a car cannot knock over')
 for(const k of ['heron','swan'])
  assert(new RegExp("knocked\\(s,g,b\\.id\\+'/"+k).test(src),'the '+k+' is never passed to knocked()')
 // and it must ask the world where the water is, in all three places: the heron's bank, the swan's
 // lane, and the swan's glide, which can run a bird off the end of a pond between two frames.
 assert((src.match(/g\.world\.surface\(/g)||[]).length>=4,
  'city/fauna-water.js no longer asks g.world.surface() where the water is')
 const chain=await readFile(new URL('../city/fauna.js',import.meta.url),'utf8')
 const arr=/const CHAIN=\[([^\]]*)\]/.exec(chain)
 assert(arr&&arr[1].split(',').map(x=>x.trim()).includes('waterFauna'),
  'waterFauna is not in the CHAIN array in city/fauna.js, so neither bird is ever drawn')
}

const w=new World(413)
// The real painter, not the chain on its own: this also proves eventArt still reaches the chain.
const draw=(b,n,t,threats=[])=>{
 const out=[]
 const s={box:(x,y,z,ww,l,h,c)=>out.push({x,y,z,w:ww,l,h,c}),person:()=>{},
  sky:{reduce:false,graphics:'high'},threats}
 eventArt(s,{t,seed:413,night:0,cards:new Set(),players:[{}],world:w},b,n,()=>0)
 return out
}
const body=(f,c,minw=0)=>f.filter(k=>k.c===c&&k.w>minw)
const afloat=(f,why)=>{for(const k of f)assert.equal(w.surface(k.x,k.y),'water',why+' is aground on '+w.surface(k.x,k.y)+' at '+k.x.toFixed(1)+','+k.y.toFixed(1))}

let herons=0,swans=0,stood=0,flew=0,glided=0,wakes=0
let slowest=1e9,fastest=0
for(let j=-26;j<=26;j++)for(let i=-26;i<=26;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b)continue
 const n=mix(413,i,j)
 const first=draw(b,n,7.3)
 const isHeron=body(first,SLATE).length>0, isSwan=body(first,DOWN,.6).length>0
 if(!isHeron&&!isSwan)continue

 if(isHeron){
  herons++
  // THE SAME BIRD, AT THE SAME PLACE, AT EVERY CLOCK TIME. Exact equality, no tolerance: this is the
  // one animal in the game whose specification is that it does not move.
  const at=body(first,SLATE)[0]
  assert.equal(body(first,SLATE).length,1,'a heron is a solitary bird and there are '+body(first,SLATE).length+' of it in '+b.id)
  for(const t of [1.1,14.7,33.2,58.9,91.4,140.6,207.3]){
   const f=draw(b,n,t), bod=body(f,SLATE)
   assert.equal(bod.length,1,'the heron in '+b.id+' vanished at t='+t)
   assert.equal(bod[0].x,at.x,'the heron in '+b.id+' has drifted '+(bod[0].x-at.x).toFixed(3)+' m across the water with no car anywhere near')
   assert.equal(bod[0].y,at.y,'the heron in '+b.id+' has drifted '+(bod[0].y-at.y).toFixed(3)+' m up the water with no car anywhere near')
   afloat(bod,'a standing heron in '+b.id)
   // the silhouette: two long legs under it, a white neck and head, and the yellow dagger. Without
   // those it is a grey brick floating at the edge of a lake.
   assert.equal(f.filter(k=>k.c===SHANK).length,2,'the heron in '+b.id+' has '+f.filter(k=>k.c===SHANK).length+' legs')
   assert.equal(f.filter(k=>k.c===DAGGER).length,1,'the heron in '+b.id+' has no bill, which is most of its head')
   assert(f.filter(k=>k.c===PALE).length>=3,'the heron in '+b.id+' has no neck to speak of')
   // TALL. That is the read at forty metres a second, and a duck is 0.3 m of body on the water.
   const mine=f.filter(k=>[SLATE,COVERT,PALE,DAGGER,SHANK].includes(k.c))
   const tall=Math.max(...mine.map(k=>k.z+k.h/2))-Math.min(...mine.map(k=>k.z-k.h/2))
   assert(tall>1,'the heron in '+b.id+' stands '+tall.toFixed(2)+' m, which is not a tall thin bird')
   assert(at.w<.45,'the heron in '+b.id+' is '+at.w.toFixed(2)+' m across the shoulders, which is not a thin one')
  }
  stood++
  // AND THEN IT GOES. A car within 80 m of the chunk is what s.hitNear is, and two seconds later the
  // bird has to be off the water. `prepare` builds the threat list the real game builds.
  {
   const s={}, g={t:0,life:1,cars:[{x:b.x+24,y:b.y,vx:0,vy:22,a:0,p:{w:2.14,l:4.49},z:0,hp:100}]}
   prepare(s,g,{x:b.x+24,y:b.y})
   assert(s.threats.length,'the rig built no threat, so this is not testing the takeoff at all')
   const low=draw(b,n,40,s.threats)
   const high=draw(b,n,42,s.threats)
   const z0=body(low,SLATE)[0], z1=body(high,SLATE)[0]
   assert(z0,'the heron in '+b.id+' disappeared the instant a car came near instead of taking off')
   assert(z1&&z1.z-z0.z>1.2,'the heron in '+b.id+' rose '+(z1?(z1.z-z0.z).toFixed(2):'0')
    +' m in the two seconds after a car came within 80 m, so it is not taking off - and the whole '
    +'point of a bird that stands dead still is the moment it stops')
   flew++
  }
 }

 if(isSwan){
  swans++
  for(const t of [3,21.5,47.8,76.2,119.9,168.4]){
   const f=draw(b,n,t)
   const hull=body(f,DOWN,.6)
   if(!hull.length)continue
   assert(hull.length<=2,hull.length+' swans in '+b.id+', which is a flock not a pair')
   afloat(hull,'a swan in '+b.id)
   // BIGGER THAN A DUCK, and plainly - this is the whole reason it is a second bird on the same water.
   for(const k of hull)
    assert(k.w*k.l*k.h>DUCK[0]*DUCK[1]*DUCK[2]*2,'a swan in '+b.id+' is '+k.w.toFixed(2)+' x '
     +k.l.toFixed(2)+' x '+k.h.toFixed(2)+', which is not plainly bigger than a duck')
   assert(f.filter(k=>k.c===BILL).length>=hull.length,'a swan in '+b.id+' has no bill')
   // THE WAKE, which is what you actually see from the road - and all of it on the water.
   const wake=f.filter(k=>k.c===WAKE||k.c===FADE)
   assert(wake.length,'a swan in '+b.id+' with no wake at all, which is the only part that reads at distance')
   afloat(wake,'a wake mark in '+b.id)
   assert(wake.every(k=>k.h<.1),'a wake mark in '+b.id+' is '+wake[0].h+' m thick, which is a plank')
   // it widens astern: the mark furthest back is the widest, or it is a tail and not a wake
   const mine=wake.filter(k=>Math.abs(k.x-hull[0].x)<.5&&hull[0].y-k.y>0).sort((p,q)=>p.y-q.y)
   if(mine.length>1)assert(mine[0].w>mine[mine.length-1].w,'the wake in '+b.id+' narrows as it goes astern')
   wakes++
  }
  // AND IT GLIDES. A pair of swans holding station exactly is a pair of garden ornaments. Measured the
  // way tools/ducks.mjs learned to: nearest neighbour rather than by index, because a bird drops out
  // of the list the moment it swims off the water and pairing by index then times two different birds.
  //
  // CONTIGUOUS QUARTER-SECOND STEPS ACROSS A WHOLE CYCLE, AND NOT THE SMALLEST OF EIGHT TWO-SECOND
  // WINDOWS, which is what this used to take, on the reasoning that “a wrap in the glide can only ever
  // inflate one”. The swan does not wrap - city/fauna-water.js was written not to - it TURNS ROUND at
  // each end of its lane, and a two-second window with a turn in the middle of it has almost no net
  // displacement in it however fast the bird is going. Seed 413 chunk -12,22 turns at t = 5.0, the
  // window the old loop happened to sample was t = 4 to 6, and the check reported 0.004 m/s and called
  // a bird gliding at a steady half a metre a second an ornament. It had said so since the day it was
  // written. A minimum is the wrong statistic for anything that changes direction on purpose.
  //
  // Both bounds keep the numbers they had. What they are asked OF is what changed, and in both
  // directions it is now stricter rather than looser:
  //  * 0.02 m/s is asked of nineteen windows in twenty instead of the single luckiest one, so a bird
  //    that holds station for a fifth of its life fails where before one good two-second window saved it.
  //    A turn is one window wide out of four hundred, which is the slack the twentieth allows for.
  //  * 1.6 m/s is asked of EVERY window, and the window is a quarter of a second rather than two, so a
  //    single-frame jump of 40 cm is now a failure instead of being averaged into a 2 s glide. That is
  //    not hypothetical: it found one. The pair's lateral wander ran off the sawtooth `u` and did not
  //    close at the end of the cycle, so both birds stepped sideways 0.46 and 0.49 m between two frames
  //    in chunk 23,-24 - 3.7 m/s - and the old window averaged it down to 0.26 and passed.
  {
   const STEP=.25, SPAN=100            // a full glide cycle is at most 78 s at half a metre a second
   const path=[]
   for(let q=0;q*STEP<=SPAN;q++){
    const A=body(draw(b,n,q*STEP),DOWN,.6)
    path.push(A.length?A:null)
   }
   const reads=[]
   for(let q=0;q+1<path.length;q++){
    const A=path[q], C=path[q+1]
    if(!A||!C)continue
    reads.push(Math.min(...A.map(k=>Math.min(...C.map(z=>Math.hypot(k.x-z.x,k.y-z.y)))))/STEP)
   }
   if(reads.length>=3){
    const srt=[...reads].sort((p,q)=>p-q)
    const mid=srt[srt.length>>1], top=srt[srt.length-1]
    const held=reads.filter(v=>v<=.02).length
    assert(held<=reads.length*.05,'the swans in '+b.id+' are under 0.02 m/s in '+held+' of '
     +reads.length+' quarter-second steps (median '+mid.toFixed(3)+' m/s), which is an ornament that '
     +'twitches rather than a bird that glides')
    assert(top<1.6,'a swan in '+b.id+' covered '+(top*STEP).toFixed(2)+' m in one quarter of a second - '
     +top.toFixed(1)+' m/s - which is either a jet ski or a step the glide takes in a single frame')
    slowest=Math.min(slowest,mid);fastest=Math.max(fastest,top)
    glided++
   }
  }
 }
}

// NEITHER OF THEM ANYWHERE DRY. The zones they are allowed in are the freshwater ones; a bird in a
// field or on a street is the failure this whole file is about, so it is asserted and not assumed.
for(const z of ['Fields','Downtown','Dune sea','Orchards','Polder farm']){
 let hit=false
 for(let i=-26;i<=26&&!hit;i++)for(let j=-26;j<=26;j++){
  w.stream(i*B,j*B,0); const c=w.at(i*B,j*B)
  if(!c||c.zone!==z)continue
  const f=draw(c,mix(413,i,j),9)
  assert.equal(body(f,SLATE).length,0,'a heron in the '+z)
  assert.equal(body(f,DOWN,.6).length,0,'a swan in the '+z)
  hit=true;break
 }
}

assert(herons>8,'only '+herons+' heron chunks found, so none of this is really tested')
assert(swans>8,'only '+swans+' swan chunks found, so none of this is really tested')
assert(stood===herons,'only '+stood+' of '+herons+' herons held still')
assert(flew===herons,'only '+flew+' of '+herons+' herons took off when a car came')
assert(glided>5,'only '+glided+' chunks had swans that measurably glided')
console.log('water birds: '+herons+' herons, every one of them standing dead still on the water and off it '
 +'within two seconds of a car; '+swans+' pairs of swans, all afloat, all bigger than a duck, '
 +glided+' chunks measurably gliding and '+wakes+' wakes entirely on the water - ok')
console.log('             the glide, over contiguous quarter-second steps across 100 s of every pair: '
 +'slowest median '+slowest.toFixed(3)+' m/s, fastest single step '+fastest.toFixed(3)+' m/s (a step '
 +'over 1.6 would be a frame the pair jumped in)')
