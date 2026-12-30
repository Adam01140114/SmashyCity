// THE CITY'S ANIMALS: ARE THEY ON THE PAVEMENT, AND DO THE PIGEONS ACTUALLY GO UP?
//
// city/fauna-city.js puts a pigeon flock and a stray cat into the city. Both of them hang their whole
// claim on something no other check in this repository asks about, so this is the check for it:
//
//  1. THE FLOCK IS NOT IN THE ROAD. The pigeons are placed off a bin, walking INWARD from it toward
//     the middle of the chunk, which is meant to keep them on the 4.28 m footway without measuring
//     the footway. That reasoning is only as good as its result, and the result is asked here of the
//     world's own surface() rather than of a ruler laid on the chunk's nominal square - the lattice
//     bends the streets, and the first version of this measurement called a perfectly placed flock
//     "2.73 m from the chunk edge" because the street it was standing on had been shifted five
//     metres by the alignment. A bend is not a bird in the road.
//
//  2. THE BURST IS A REAL REACTION AND NOT A LOOP. This is the whole animal. The flock bursts upward
//     when a car is bearing down on it, and the first version of that code wrote the moment down on
//     every frame a car was in range - which pinned "when it was startled" to "now" and meant NOT ONE
//     BIRD EVER LEFT THE GROUND. It drew 27 boxes a chunk in 469 chunks, it moved (the heads peck,
//     the bodies shuffle), it passed tools/faunasplit.mjs, and the burst it was written for did not
//     exist. So what is asserted here is HEIGHT OFF THE GROUND, before and during, with a car that
//     really drives at them - and the quiet case is asserted just as hard, because a flock that is
//     permanently in the air is the same failure the other way up and looks far worse.
//
// Both are mutation tested: latch the startle open and 2 goes red; drop the inward offset to zero and
// 1 goes red. Neither can pass on an animal that is not there.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {eventArt} from '../city/happenings.js'
// THE REAL GROUND, NOT A FLAT PLANE. city/streets.js hands eventArt `ground` from city/terrain.js;
// this passed `()=>0` positionally, which is why a grep for `G:()=>0` never found it. Under the
// plane every pigeon in the sweep was drawn at z=0.115 EXACTLY - so every height test below was a
// test of the constant the painter adds to G, and said nothing whatever about where the bird stood.
// Measured: with real ground the city's pigeons stand on terrain running -0.081 m to 33.047 m, and
// the old absolute tests fail 1,980 of 3,483 perfectly correct birds. See AUDIT.md, "Every fauna
// check has been measuring a world that does not exist".
import {ground} from '../city/terrain.js'
// HOW FAR A BOX IS OFF THE GROUND UNDER IT, which is the only reading of a height here that means
// anything. fauna-city.js samples G at the bird's SETTLED point and the drawn point jitters 3.5 cm
// off it, so on a slope this reads a centimetre or two out - measured, the settled band is 0.0958 to
// 0.1279 m across the whole sweep against a painter offset of 0.115, and at the peak of a burst it
// overstates the climb by 0.014 m because the bird has flown 0.86 m outward onto lower ground.
const up=k=>k.z-ground(SEED,k.x,k.y)

const SEED=413
const src=await readFile(new URL('../city/fauna-city.js',import.meta.url),'utf8')
assert(!/Math\.random/.test(src),'city/fauna-city.js calls Math.random(), so its animals change '
 +'every time the chunk streams back in')

// The real painter, driven the way city/streets.js drives it, so what is measured is what is drawn.
const w=new World(SEED)
const paint=(b,n,t,threats=[])=>{
 const out=[]
 const s={box:(x,y,z,ww,l,h,c,yaw)=>out.push({x,y,z,w:ww,l,h,c,yaw}),person:()=>{},
  sky:{reduce:false,graphics:'high'},threats,struck:new Map(),frights:new Map(),focus:{x:b.x+24,y:b.y+24}}
 // THE CLOCK LIVES ON THE GAME, not in the call. eventArt reads `g.t` and hands it on to the chain,
 // so a paint() that took a `t` and never set it measured the same instant over and over - which is
 // how the first run of this file watched a cat for 42 seconds and reported that it never moved.
 G.t=t
 eventArt(s,G,b,n,ground)
 return out
}
// one game object across the whole run, because the flock's startle is remembered on it
const G={t:0,seed:SEED,night:0,cards:new Set(),players:[{}],cars:[],leaves:[],world:w}
// a car with real speed, real heading and a real body, aimed at a point from `d` metres away
const threatAt=(x,y,d,speed)=>[{a:{x:x+d,y,vx:-speed,vy:0,z:0,hp:1,a:Math.PI/2,p:{w:1.84,l:4.42}},
 speed,x:-1,y:0}]
// the pigeon body and the cat body, by the exact box each is drawn as
const birds=f=>f.filter(k=>k.w===.15&&k.l===.235&&k.h===.13)
const cats=f=>f.filter(k=>k.w===.16&&k.l===.46&&k.h===.15)

// ---------------------------------------------------------------- 1. where they are
const surf=new Map(), catSurf=new Map()
let pigChunks=0,catChunks=0,pigZones=new Map(),catZones=new Map(),boxes=0
for(let j=-30;j<=30;j++)for(let i=-30;i<=30;i++){
 w.stream(i*B,j*B,1); const b=w.at(i*B,j*B)
 if(!b||b.rural)continue
 const n=mix(SEED,i,j)
 if(n%3>1)continue
 const f=paint(b,n,7.3)
 const bs=birds(f),cs=cats(f)
 boxes+=f.length
 for(const k of bs){
  // THE WORLD'S OWN ANSWER, not a ruler on the chunk's square. A bird on 'road' is in the traffic.
  const sf=w.surface(k.x,k.y)
  surf.set(sf,(surf.get(sf)||0)+1)
  assert(sf!=='road'&&sf!=='bridge'&&sf!=='water',
   'a pigeon is standing on '+sf+' at '+k.x.toFixed(1)+','+k.y.toFixed(1)+' in '+b.id+' ('+b.zone
   +') - the flock is meant to be on the pavement, and the whole of its placement is the walk inward '
   +'from the bin that is supposed to guarantee it')
  // ON ITS FEET rather than floating or sunk: the body box sits 11.5 cm above the ground UNDER IT.
  // This was `k.z>.1&&k.z<4` on the absolute z, which on the flat plane was 0.115 for every bird in
  // the sweep and on the real terrain is anything from 0.034 m to 33.155 m - the altitude of the
  // street, not the posture of the bird. The window is 5 cm to 45 cm now: well inside the 0.75 m
  // bonnet that decides whether a bird can be run over, so a flock that is quietly airborne here
  // can no longer hide, and wide enough for the 3.5 cm jitter over a slope.
  assert(up(k)>.05&&up(k)<.45,'a pigeon '+up(k).toFixed(3)+' m off the ground in '+b.id
   +' (drawn at z='+k.z.toFixed(2)+' on '+ground(SEED,k.x,k.y).toFixed(2)+' m of terrain)')
 }
 if(bs.length){pigChunks++;pigZones.set(b.zone,(pigZones.get(b.zone)||0)+1)
  assert(bs.length===9,bs.length+' pigeons in '+b.id+', and a flock is nine')}
 for(const k of cs)catSurf.set(w.surface(k.x,k.y),(catSurf.get(w.surface(k.x,k.y))||0)+1)
 if(cs.length){catChunks++;catZones.set(b.zone,(catZones.get(b.zone)||0)+1)
  assert(cs.length===1,cs.length+' stray cats in '+b.id+', and a stray is one')}
}
assert(pigChunks>120,'only '+pigChunks+' flocks in the whole city sweep')
assert(catChunks>50,'only '+catChunks+' stray cats in the whole city sweep')
assert(pigZones.size>3,'the flock only reaches '+pigZones.size+' zones, so it is a rule for one place')
console.log('pigeons: '+pigChunks+' flocks and '+catChunks+' cats across '+pigZones.size+' zones')
console.log('         flocks by zone  '+[...pigZones].sort((a,b)=>b[1]-a[1]).map(x=>x[0]+' '+x[1]).join(', '))
console.log('         cats by zone    '+[...catZones].sort((a,b)=>b[1]-a[1]).map(x=>x[0]+' '+x[1]).join(', '))
console.log('         every bird stands on '+[...surf].sort((a,b)=>b[1]-a[1]).map(x=>x[0]+' '+x[1]).join(', ')
 +' - no bird on road, bridge or water')
console.log('         the cat crosses   '+[...catSurf].sort((a,b)=>b[1]-a[1]).map(x=>x[0]+' '+x[1]).join(', ')
 +' - it is MEANT to reach the road, which is why it can be run over')

// ---------------------------------------------------------------- 2. does the flock really go up?
// One chunk, watched across a whole cycle quiet, and then with a car driven at it.
let B0=null,N0=null
for(let j=-30;j<=30&&!B0;j++)for(let i=-30;i<=30&&!B0;i++){
 w.stream(i*B,j*B,1); const b=w.at(i*B,j*B); if(!b||b.rural)continue
 const n=mix(SEED,i,j); if(n%3)continue
 if(birds(paint(b,n,7.3)).length===9){B0=b;N0=n}
}
assert(B0,'no flock to watch')
const bin=B0.items.find(o=>o.type==='bin'&&!o.gone)
const highest=f=>Math.max(...birds(f).map(up))

// QUIET. Thirty seconds of clock with no car anywhere, which is most of the game.
let quietTop=0
for(let t=0;t<30;t+=.25)quietTop=Math.max(quietTop,highest(paint(B0,N0,t)))
assert(quietTop<.3,'the flock sits at '+quietTop.toFixed(2)+' m with no car within a hundred metres, '
 +'so it is permanently in the air and the burst means nothing')

// A CAR. Twenty-five metres a second, from 30 m out, straight past the bin - and the flock watched
// every tenth of a second through it. The car keeps going afterwards rather than being parked on top
// of them, or the startle re-arms and the measurement flatters itself.
let peak=0,peakAt=0,liftedFor=0,backDown=null,atPass=0
const t0=40
for(let t=t0;t<t0+9;t+=.1){
 const d=30-(t-t0)*25
 const top=highest(paint(B0,N0,t,threatAt(bin.x,bin.y,d,25)))
 if(top>peak){peak=top;peakAt=t-t0}
 // WHERE THE FLOCK IS AT THE MOMENT THE CAR IS ON TOP OF IT, which is the assertion that matters and
 // the one this check did not have at first. Peak height alone is not the property: with the startle
 // written down on every frame instead of latched, the flock still reaches 3.5 m - it just does it
 // 3.9 seconds in, once the car has gone past and stopped refreshing the moment, so the birds sit
 // tight while the car runs them down and then burst at an empty street. That mutation passed a
 // height-only check and is the whole failure this file exists to catch, so the height is asked for
 // HERE, as the bonnet arrives.
 if(Math.abs(d)<1)atPass=Math.max(atPass,top)
 if(top>.5)liftedFor+=.1
 else if(peak>.5&&backDown==null)backDown=t-t0
}
assert(peak>2.4,'a car at 25 m/s drove straight through the flock and the highest any bird got was '
 +peak.toFixed(2)+' m. The pigeons do not react to a car at all - which is the one thing they are for.')
assert(atPass>1.5,'when the car drew level with the flock the highest bird was '+atPass.toFixed(2)
 +' m off the ground. The burst is happening, but not until after the car has gone past - so the '
 +'birds hold still while they are run over and take off at an empty road.')
assert(liftedFor>1.5&&liftedFor<6,'the flock was off the ground for '+liftedFor.toFixed(1)+'s')
assert(backDown!=null,'the flock never came back down after the car had gone')
console.log('         a car at 25 m/s: '+atPass.toFixed(2)+' m up as it draws level, peaks at '
 +peak.toFixed(2)+' m '+peakAt.toFixed(1)+'s in, airborne '+liftedFor.toFixed(1)+'s, down by '
 +backDown.toFixed(1)+'s')

// AND NOT TO A CAR THAT IS NOT COMING. Parked, crawling, or a long way off - none of them is a reason
// to leave a pavement, and a flock that goes up for any car at all is a loop with extra steps.
G.pigeonUp=null
let idleTop=0
for(let t=80;t<86;t+=.25)idleTop=Math.max(idleTop,highest(paint(B0,N0,t,threatAt(bin.x,bin.y,34,7))))
assert(idleTop<.3,'a car 34 m away at 7 m/s put the flock '+idleTop.toFixed(2)+' m into the air')
console.log('         a car 34 m off at 7 m/s: highest bird '+idleTop.toFixed(2)+' m - they stay put')

// ---------------------------------------------------------------- 3. the cat crosses, and bolts
let B1=null,N1=null
for(let j=-30;j<=30&&!B1;j++)for(let i=-30;i<=30&&!B1;i++){
 w.stream(i*B,j*B,1); const b=w.at(i*B,j*B); if(!b||b.rural)continue
 const n=mix(SEED,i,j); if(n%3!==1)continue
 if(cats(paint(b,n,7.3)).length===1){B1=b;N1=n}
}
assert(B1,'no stray cat to watch')
const spot=t=>cats(paint(B1,N1,t))[0]
const first=spot(0)
let near=1e9,far=0
for(let t=0;t<42;t+=.1){
 const k=spot(t); if(!k)continue
 const d=Math.hypot(k.x-first.x,k.y-first.y)
 if(d<near)near=d; if(d>far)far=d
}
assert(far-near>2.2,'the cat only ever moves '+(far-near).toFixed(2)+' m, so it is not crossing anything')
// IT HAS SOMEWHERE SAFE TO BE. The cat is MEANT to reach the road - that is what the gap is for and
// why it can be run over - but the far end of its crossing has to be pavement, or it is not crossing
// anything, it is living in the traffic. This is also what catches a gap found DIAGONALLY ACROSS A
// JUNCTION between two cars parked on different kerbs: both ends of that one are carriageway.
{
 let worst=null
 for(let j=-30;j<=30;j++)for(let i=-30;i<=30;i++){
  w.stream(i*B,j*B,1); const b=w.at(i*B,j*B)
  if(!b||b.rural)continue
  const n=mix(SEED,i,j); if(n%3!==1)continue
  // t chosen inside the long stretch the cycle spends on the pavement
  const k=cats(paint(b,n,(21-n%21)%21+1))[0]
  if(!k)continue
  const sf=w.surface(k.x,k.y)
  if(sf==='road'||sf==='bridge'||sf==='water')worst=[b.id,b.zone,sf,k.x,k.y]
 }
 assert(!worst,'the stray cat in '+(worst||[])[0]+' ('+(worst||[])[1]+') is standing on '
  +(worst||[])[2]+' at the point in its cycle where it is meant to be back on the pavement, so it '
  +'has no safe end to its crossing at all')
 console.log('         and at the pavement end of the cycle every cat in the sweep is off the road')
}
// and it is pointed the way it is going - a cat drawn without yaw is a brick
assert(spot(0).yaw!==undefined&&Math.abs(spot(0).yaw)>0,'the cat is drawn with no yaw, so its long '
 +'body lies across its own direction of travel')
// BOLTING. At the moment it is furthest out - crouched at the kerb - a car bearing down must put it
// back on the pavement, and the measure of that is that it is FURTHER from the kerb than it was.
let outAt=0,outD=0
for(let t=0;t<21;t+=.05){const k=spot(t);const d=Math.hypot(k.x-first.x,k.y-first.y);if(d>outD){outD=d;outAt=t}}
const held=spot(outAt)
const fled=cats(paint(B1,N1,outAt,threatAt(held.x,held.y,9,22)))[0]
const moved=Math.hypot(fled.x-held.x,fled.y-held.y)
assert(moved>1.2,'a car came at the cat from 9 m at 22 m/s and it moved '+moved.toFixed(2)
 +' m - it is sitting in the road waiting to be hit rather than bolting for the pavement')
console.log('         the cat crosses '+(far-near).toFixed(2)+' m of gap, and bolts '+moved.toFixed(2)
 +' m for the pavement when a car comes at it')

// ---------------------------------------------------------------- 4. both of them fall over
// knocked() has to be REACHABLE, not merely called: the burst is a time rather than a distance partly
// so that a fast car still arrives while the near birds are barely off the ground.
const hit=(b,n,t,x,y)=>{
 const s={box:()=>{},person:()=>{},sky:{reduce:false,graphics:'high'},struck:new Map(),frights:new Map(),
  threats:threatAt(x,y,0,26),focus:{x:b.x+24,y:b.y+24}}
 const out=[]
 s.box=(X,Y,z,ww,l,h,c,yaw)=>out.push({x:X,y:Y,z,w:ww,l,h,c,yaw})
 G.t=t
 eventArt(s,G,b,n,ground)
 return {out,struck:s.struck}
}
G.pigeonUp=null
const bird0=birds(paint(B0,N0,200))[0]
const pk=hit(B0,N0,200,bird0.x,bird0.y)
assert(pk.struck.size>0,'a car driven onto the flock at 26 m/s struck nothing: a pigeon cannot be '
 +'run over, so the knock-down on it is decoration')
const cat0=cats(paint(B1,N1,205))[0]
const ck=hit(B1,N1,205,cat0.x,cat0.y)
assert(ck.struck.size>0,'a car driven onto the cat at 26 m/s struck nothing')
console.log('         run over: '+pk.struck.size+' pigeon(s) and '+ck.struck.size+' cat go down under a car')

// ---------------------------------------------------------------- 5. the same every time
// A second world on the same seed must draw the identical flock, or something in there is reading a
// clock or an RNG and the animal changes when the chunk streams back in.
const w2=new World(SEED)
for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++)w2.stream(B0.x+24+di*B,B0.y+24+dj*B,1)
const b2=w2.at(B0.x+24,B0.y+24)
assert(b2&&b2.id===B0.id,'could not re-stream '+B0.id)
G.pigeonUp=null
const a=birds(paint(B0,N0,11.5)).map(k=>k.x.toFixed(4)+','+k.y.toFixed(4)+','+k.c).join(' ')
G.pigeonUp=null
const c=birds(paint(b2,N0,11.5)).map(k=>k.x.toFixed(4)+','+k.y.toFixed(4)+','+k.c).join(' ')
assert(a===c&&a.length,'the flock is in different places in two freshly streamed copies of the same '
 +'chunk, so it is not a function of the chunk hash and the clock')
console.log('         identical in a freshly streamed copy of the chunk: '+boxes+' boxes swept')
