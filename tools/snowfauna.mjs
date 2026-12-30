// THE WOLF PACK AND THE MOOSE (city/fauna-snow.js).
//
// tools/faunasplit.mjs already holds the wiring: claimed once, in the chain, and drawing somewhere.
// What it CANNOT see is the thing that actually goes wrong when several agents put animals in the
// same place, and the three things that make these two animals the animals they are:
//
//  1. TWO PAINTERS OVER ONE CHUNK. The chain asks one file and then the other and the first to say
//     yes wins, so a snow predicate that overlaps the reindeer's (`n%4===1`, fauna-herds.js) does not
//     ADD an animal - it silently REPLACES one, and faunasplit stays green because the reindeer still
//     draw in the chunks that are left. This is the whole reason the check exists, and it is asked of
//     the painters themselves rather than of the arithmetic, so it keeps holding if either predicate
//     is rewritten.
//  2. THE MOOSE IS THE TALL ONE. "Far taller than anything else" is the entire brief for it: a moose
//     drawn at reindeer height is not a smaller moose, it is a dark reindeer. Held as a measurement
//     off the boxes, with the palmate rack - the widest thing on the animal, and high up - held too,
//     because the rack is what you read at the distance you pass one.
//  3. THE WOLVES ARE A LOW FILE. Five of them, strung out along the way they are going and close to
//     the ground. If they come out tall, or in a clump, they are deer.
//
// And both must stand ON the ground and must topple when a car goes through them, which is the one
// thing this game must never get wrong (city/fauna.js).
import assert from 'node:assert/strict'
import {World,B,SNOWS} from '../city/world.js'
import {mix} from '../city/region.js'
import {prepare} from '../city/reactions.js'
import {snowFauna} from '../city/fauna-snow.js'
import {herdsFauna} from '../city/fauna-herds.js'
import {knocked} from '../city/happenings.js'

const SEED=413, GROUND=11.5
const mod=(v,m)=>(v%m+m)%m

// one call on one chunk: returns what drew and every box it put down
function paint(painter,b,n,t,{car=null,ground=GROUND}={}){
 const boxes=[]
 const s={box:(...a)=>boxes.push(a)}
 const g={t,seed:SEED,night:0,cards:new Set(),players:[{}],cars:car?[car]:[],life:1}
 prepare(s,g,{x:b.x+24,y:b.y+24})
 s.hitNear=!!car
 const plain=(...a)=>s.box(...a)
 const got=painter({s,g,b,n,G:()=>ground,t,x:b.x+24,y:b.y,plain,knocked,mod})
 return {got,boxes}
}
const extent=boxes=>({
 lo:Math.min(...boxes.map(([,,z,,,h])=>z-h/2)), hi:Math.max(...boxes.map(([,,z,,,h])=>z+h/2)),
 wide:Math.max(...boxes.map(([,,,w])=>w)),
 ax:[Math.min(...boxes.map(([x,,,w])=>x-w/2)),Math.max(...boxes.map(([x,,,w])=>x+w/2))],
 ay:[Math.min(...boxes.map(([,y,,,l])=>y-l/2)),Math.max(...boxes.map(([,y,,,l])=>y+l/2))]
})

// ---- 1. nobody is painted over. Every snow chunk in the sweep, asked of BOTH files.
const w=new World(SEED)
const seen={}, both=[]
let snow=0
for(let j=-26;j<=26;j++)for(let i=-26;i<=26;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B); if(!b||!SNOWS.includes(b.zone))continue
 snow++
 const n=mix(SEED,i,j)
 // t is swept, because both files phase-gate on the clock and a single instant hides an overlap:
 // at one moment the reindeer are off-frame and the chunk looks like it is only ever the wolves'.
 let mine=null, theirs=null
 for(let k=0;k<60;k++){
  const t=k*.9
  mine=paint(snowFauna,b,n,t).got||mine
  theirs=paint(herdsFauna,b,n,t).got||theirs
 }
 if(mine)seen[mine]=(seen[mine]||0)+1
 if(theirs)seen[theirs]=(seen[theirs]||0)+1
 if(mine&&theirs)both.push(b.id+' '+b.zone+': '+mine+' and '+theirs)
}
assert(snow>30,'only '+snow+' snow chunks in the sweep - this check is measuring almost nothing')
assert(!both.length,both.length+' snow chunk(s) are claimed by city/fauna-snow.js AND by '
 +'city/fauna-herds.js, so whichever the chain asks second never draws there and the animal that '
 +'should be in the world simply is not: '+both.slice(0,4).join('; '))
for(const k of ['wolves','moose'])assert(seen[k],'no snow chunk in the sweep ever drew the '+k)
assert(seen.reindeer,'the reindeer have stopped drawing in snow country altogether - the thing this '
 +'check exists to prevent has happened somewhere other than on a shared chunk')

// ---- a chunk that each predicate accepts, to measure the animal itself on
const pick=name=>{
 for(let j=-26;j<=26;j++)for(let i=-26;i<=26;i++){
  w.stream(i*B,j*B,0); const b=w.at(i*B,j*B); if(!b)continue
  const n=mix(SEED,i,j)
  for(let k=0;k<60;k++)if(paint(snowFauna,b,n,k*.9).got===name)return {b,n}
 }
 assert.fail('no chunk in the sweep is '+name)
}
const WOLF=pick('wolves'), MOOSE=pick('moose')

// ---- 2. the moose is the tall one, and the rack is what you read
{
 let hi=-Infinity, rack=null, boxes=null
 for(let k=0;k<1200;k++){
  const t=k*.07
  const got=paint(snowFauna,MOOSE.b,MOOSE.n,t)
  assert.equal(got.got,'moose')
  assert(got.boxes.length>14,'a moose made of '+got.boxes.length+' boxes')
  const e=extent(got.boxes)
  if(e.hi>hi){hi=e.hi;boxes=got.boxes;rack=e}
 }
 assert(hi-GROUND>2.6,'the moose stands '+(hi-GROUND).toFixed(2)+' m at its tallest. It is the one '
  +'animal in this world that is taller than the car, and at under 2.6 m it is a dark reindeer')
 assert(hi-GROUND<3.4,'the moose is '+(hi-GROUND).toFixed(2)+' m tall, which is a giraffe')
 // the palmate rack: the widest box on the animal, and high up. A moose whose widest box is its
 // body has branched antlers or none, and the silhouette is gone.
 const widest=boxes.reduce((m,o)=>o[3]>m[3]?o:m)
 assert(widest[3]>.9,'the widest box on the moose is '+widest[3]+' m across - the palmate antlers are '
  +'most of what you see of one, so they have to be the widest thing on it')
 assert(widest[2]-GROUND>2.2,'the widest box is only '+(widest[2]-GROUND).toFixed(2)+' m up, so it is '
  +'the body rather than the rack')
 const spread=rack.ax[1]-rack.ax[0]
 assert(spread>2,'the rack spreads '+spread.toFixed(2)+' m, which reads as a head rather than antlers')
 console.log('snow fauna: the moose stands '+(hi-GROUND).toFixed(2)+' m with its head up, '+boxes.length
  +' boxes, a rack '+spread.toFixed(2)+' m across whose palms are '+widest[3].toFixed(2)+' m slabs')
}

// ---- 3. the wolves are a low file of five
{
 let best=null
 for(let k=0;k<1200;k++){
  const t=k*.07
  const got=paint(snowFauna,WOLF.b,WOLF.n,t)
  assert.equal(got.got,'wolves')
  if(!got.boxes.length)continue
  const e=extent(got.boxes)
  assert(e.hi-GROUND<1.1,'a wolf is '+(e.hi-GROUND).toFixed(2)+' m tall. Long and LOW is the whole '
   +'silhouette: at that height this is a grey deer')
  if(!best||got.boxes.length>best.n)best={n:got.boxes.length,e}
 }
 assert(best,'the wolves never drew a box at any point in the cycle')
 assert(best.n>=55,'the whole pack at once is '+best.n+' boxes, so there are not five wolves in it')
 const along=best.e.ay[1]-best.e.ay[0]
 assert(along>4,'the pack is '+along.toFixed(2)+' m long, which is a huddle - they travel nose to '
  +'tail, and the line is half of what you read')
 assert(along>(best.e.ax[1]-best.e.ax[0]),'the pack is wider across than it is long, so it is abreast '
  +'rather than in file')
 console.log('            the pack is five wolves, '+best.n+' boxes, '+along.toFixed(1)+' m nose to '
  +'tail and '+(best.e.hi-GROUND).toFixed(2)+' m at the ear')
}

// ---- 4. both stand ON the ground, at whatever height the ground is
for(const [name,{b,n}] of [['wolves',WOLF],['moose',MOOSE]])
 for(const ground of [0,GROUND,-4.25]){
  let touched=false
  for(let k=0;k<400;k++){
   const got=paint(snowFauna,b,n,k*.21,{ground})
   if(!got.boxes.length)continue
   const lo=extent(got.boxes).lo
   assert(lo>ground-.02,name+' has a box '+(ground-lo).toFixed(2)+' m under the ground')
   if(lo<ground+.06)touched=true
  }
  assert(touched,name+' never puts a foot on the ground at height '+ground+' - it floats above it')
 }

// ---- 5. a car through them topples them. Not "knocked() was called" - the boxes have to come down.
//
// Measured half a second AFTER the hit, not on the frame of it: reactions.js deliberately starts a
// knock-down upright and tilts it over DOWN seconds, so the frame the car arrives on looks exactly
// like no hit at all. The first version of this block compared the hit frame with the standing one,
// found nothing had moved, and was about to be read as "the animals do not fall over".
//
// Which means the rig has to be ONE s and g carried across calls, because the knock-down lives in
// s.struck: a fresh s per frame forgets it was ever hit.
for(const [name,{b,n}] of [['wolves',WOLF],['moose',MOOSE]]){
 let fell=0,stood=0,hits=0,worst=0
 for(let k=0;k<200;k++){
  const t=k*.43
  const ref=paint(snowFauna,b,n,t+.5)
  if(!ref.boxes.length)continue
  const now=paint(snowFauna,b,n,t).boxes
  if(!now.length)continue
  stood++
  // one rig, carried: the car goes through at t, and the animal is drawn again half a second later
  // with the car gone - which is when it should be on its side.
  const boxes=[]
  const s={box:(...a)=>boxes.push(a)}
  const g={t,seed:SEED,night:0,cards:new Set(),players:[{}],life:1,
   // ON one of the animals, not on the middle of the group: a pack is nine metres nose to tail, so
   // its centroid is the gap between two wolves and a car parked there hits nobody. The first box
   // each of these painters puts down is that animal's own body, at its own anchor.
   cars:[{x:now[0][0],y:now[0][1],vx:0,vy:20,a:0,p:{w:2.14,l:4.49},z:0,hp:100}]}
  const plain=(...a)=>s.box(...a)
  prepare(s,g,{x:b.x+24,y:b.y+24}); s.hitNear=true
  snowFauna({s,g,b,n,G:()=>GROUND,t,x:b.x+24,y:b.y,plain,knocked,mod})
  assert(s.struck.size,'a car driven straight through the '+name+' at 20 m/s recorded nothing at all, '
   +'so they are never passed to knocked() under a key of their own')
  boxes.length=0
  g.t=t+.5; g.cars=[]; prepare(s,g,{x:b.x+24,y:b.y+24}); s.hitNear=true
  snowFauna({s,g,b,n,G:()=>GROUND,t:g.t,x:b.x+24,y:b.y,plain,knocked,mod})
  // THE ANIMAL THAT WAS HIT, not the group. A pack is five animals and the car goes through one of
  // them; the other four are standing because nothing touched them, so the tallest box in the chunk
  // is still at full height and a measurement of the chunk says nothing fell. The struck animal is
  // exactly the boxes that MOVED - same t, same phase, so the two draws line up index for index.
  // EVERY NUMBER IS A NUMBER. This is not pedantry: reactions.js identifies a figure by `n` and
  // varies the throw with `n % 4`, which is an index for a pavement figure and a NAME for an animal -
  // and '3,4/deer0' % 4 is NaN. So every animal in this game that was run over was thrown to NaN, NaN
  // and vanished. The TOPPLE was perfect, because the tilt does not go through the arithmetic that
  // broke, so a check that measures only how far the top came down goes green on it - this one did,
  // until it was mutation tested against the bug it had just found.
  for(const o of boxes)for(const q of [0,1,2,3,4,5])
   assert(Number.isFinite(o[q]),'a box of the '+name+' half a second after being hit is at ['
    +o.slice(0,3).join(', ')+'] - not a number, so the animal does not topple, it disappears')
  if(boxes.length!==ref.boxes.length)continue
  const moved=boxes.map((o,q)=>o.join()!==ref.boxes[q].join()?q:-1).filter(q=>q>=0)
  // NOTHING MOVED IS NOT AUTOMATICALLY A FAULT, and working out why cost an hour. A pack is phase
  // gated: the wolf the car went through can have loped out of frame in the half second since, with
  // another coming into frame behind it, so the chunk has the same number of boxes in it and not one
  // of them belongs to the animal that was hit. That is the world behaving correctly.
  //
  // So those moments are skipped rather than failed - and `hits` counts the ones that were NOT
  // skipped, with a floor under it below. If knocked() ever stops working, nothing moves in ANY
  // moment, hits stays at nought and the floor is what fails. The check keeps its teeth; it just
  // stops blaming the painter for an animal that left.
  if(!moved.length)continue
  hits++
  const refTop=Math.max(...moved.map(i=>ref.boxes[i][2]+ref.boxes[i][5]/2))-GROUND
  const low=Math.max(...moved.map(i=>boxes[i][2]+boxes[i][5]/2))-GROUND
  if(refTop<.2)continue
  if(low<refTop*.62){fell++;worst=Math.max(worst,refTop-low)}
 }
 assert(stood>20,name+' was only standing in '+stood+' of the sampled moments')
 assert(hits>20,'a car was driven straight through the '+name+' in '+stood+' separate moments and in '
  +'only '+hits+' of them did a single box of the animal move afterwards. They are being handed to '
  +'knocked() and the result is doing nothing - which is what a car driving THROUGH an animal looks '
  +'like, and is the one thing this game must never do')
 assert(fell>hits*.5,'half a second after a car went through them at 20 m/s, only '+fell+' of '+hits
  +' of the '+name+' had come down. An animal you drive through and that stays standing is scenery')
 console.log('            a car at 20 m/s puts the '+name+' down in '+fell+' of the '+hits
  +' moments it could be followed, dropping the top of it by up to '+worst.toFixed(2)+' m')
}

console.log('            '+snow+' snow chunks swept: wolves in '+seen.wolves+', a moose in '+seen.moose
 +', reindeer in '+seen.reindeer+', and no chunk claimed by two files')
