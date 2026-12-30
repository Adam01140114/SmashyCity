// THE PATROL IS ON A FENCE THAT EXISTS, AND THE HARE REALLY STOPS AND REALLY BOLTS.
//
// city/fauna-outpost.js makes three claims that nothing else in this repository can see, and all
// three are the kind that stay true-sounding while being wrong:
//
//  1. "The dogs walk the chain-link." A patrol is the only thing in this game whose whole point is
//     that it is ON something. Two dogs pacing a line four metres from where the wire actually is
//     look exactly like two dogs pacing the wire, in every screenshot and in every box count, and
//     the only way to tell is to compare the boxes against the chunk's own items. Which matters:
//     city/verge.js DROPS any fence section that `clear()` says would land on something, so a chunk
//     can hold section 0 and section 3 and nothing between them. The first version of fenceRun took
//     the outer hull of whatever survived, and on Training ground -31,-47 in seed 413 that is a
//     24 m "fence" with thirteen metres of open air down the middle - and the dogs walked the air.
//     This check is what found that, and it is why the run is contiguous now.
//  2. "It sits perfectly still and then crosses thirty metres in two seconds." Both halves are the
//     animal. A hare that is always drifting is a slow deer; one that never bolts is a rock.
//  3. "Neither of them stands on the herds' chunks." The chain in city/fauna.js asks fauna-herds.js
//     FIRST, so a chunk both files accept is one this file silently never draws in - a whole animal
//     lost with nothing anywhere to say so. tools/faunasplit.mjs cannot see it: all it ever asks is
//     the chain, and the chain's answer for such a chunk is a perfectly healthy 'sweets'.
//
// KEPT SMALL ON PURPOSE. Ten agents share this Mac and world.generate() is the expensive call, so
// every chunk here is generated ONCE and every assertion is made off the stored block. Two windows
// rather than one, because the military country has no desert and no candy anywhere in it - the
// first version swept the military window for both and reported "0 jackrabbit chunks", which is a
// perfectly accurate measurement of the wrong place.
import assert from 'node:assert/strict'
import {generate,MILS,CANDIES,DESERTS} from '../city/world.js'
import {mix} from '../city/region.js'
import {outpostFauna} from '../city/fauna-outpost.js'
import {herdsFauna} from '../city/fauna-herds.js'
import {knocked} from '../city/happenings.js'
// THE REAL GROUND, NOT A FLAT PLANE. city/streets.js hands the painters `ground` from
// city/terrain.js; this handed them a plane at z=0, so every dog and every hare in this check stood
// at an altitude the game never puts them at. See AUDIT.md, "Every fauna check has been measuring a
// world that does not exist".
import {ground} from '../city/terrain.js'

const mod=(v,m)=>(v%m+m)%m
const SEED=413
// Army base (`mesh` panels from world.js, a run ACROSS the chunk) and Solar farm / Training ground /
// Rail line (`wirefence` from verge.js, a run UP it) are both in the military window, which is the
// point of that window: the fence's axis is read off the item's own footprint, so a check that only
// ever sees one axis has not tested the reading at all.
const MIL_W=[-40,-26,-52,-34], HARE_W=[-40,40,24,31]
const FENCE=new Set(['wirefence','mesh'])

const paint=(b,n,t,fn=outpostFauna)=>{
 const out=[]
 const s={box:(x,y,z,w,l,h,c)=>out.push({x,y,z,w,l,h,c}),hitNear:false,threats:[]}
 const g={t,seed:SEED,night:0,cards:new Set(),players:[{}]}
 const got=fn({s,g,b,n,G:ground,t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,mod})
 return {got,out}
}
// How far a box is from a fence section's footprint, as a RECTANGLE and not as a radius: a 6 m
// section is 6 m long, and measuring to its centre calls the far end of its own panel 3 m away.
const off=(k,o)=>Math.hypot(Math.max(0,Math.abs(k.x-o.x)-o.w/2-k.w/2),
                            Math.max(0,Math.abs(k.y-o.y)-o.l/2-k.l/2))
const nearest=(k,f)=>f.reduce((m,o)=>Math.min(m,off(k,o)),Infinity)
// A dog is staggered 1.5 m off the wire, the one behind it 2.75 m, and its own boxes reach a little
// further - so inside 4 m is beside the fence and outside it is not. Mutation-tested: put the hull
// version of fenceRun back and Training ground -31,-47 comes out at 7.0 m and this fails.
const BESIDE=4
const centre=o=>[o.reduce((a,k)=>a+k.x,0)/o.length,o.reduce((a,k)=>a+k.y,0)/o.length]

const sweep=(w,want)=>{
 const hits=[]
 for(let j=w[2];j<=w[3];j++)for(let i=w[0];i<=w[1];i++){
  const b=generate(SEED,i,j), n=mix(SEED,i,j), r=paint(b,n,7.3)
  if(r.got!==want)continue
  // THE HERDS DO NOT ALSO OWN IT. Asked of the same chunk, off the same block.
  assert(!paint(b,n,7.3,herdsFauna).got,b.id+' ('+b.zone+') is accepted by BOTH fauna-herds.js and '
   +'fauna-outpost.js. The chain asks herds first, so this file draws nothing there and no other '
   +'check in the repository can tell. Pick a different residue of the same modulus.')
  hits.push({b,n,out:r.out,f:(b.items||[]).filter(o=>FENCE.has(o.type))})
 }
 return hits
}

// ---------------------------------------------------------------------------------------------
// THE PATROL
const dogs=sweep(MIL_W,'guardDogs')
assert(dogs.length>=25,'only '+dogs.length+' patrols in the military window, which is not enough to '
 +'measure anything')
const axis={X:0,Y:0}
for(const {b,out,f} of dogs){
 assert(MILS.includes(b.zone),'a guard dog patrol in '+b.zone+', which is not a military zone')
 assert(f.length>=2,'a patrol at '+b.id+' with '+f.length+' fence sections in the chunk at all')
 axis[f[0].l>f[0].w?'Y':'X']++
 // EVERY box, not the middle of the dog: one whose nose is on the wire and whose tail is six metres
 // off it is not a dog.
 for(const k of out){
  const d=nearest(k,f)
  assert(d<=BESIDE,'a guard dog box at '+b.id+' is '+d.toFixed(1)+' m from the nearest real fence '
   +'section - the patrol is walking ground, not wire')
 }
 // THE EARS, which are the whole silhouette at forty metres. Two boxes a side no wider than 12 cm
 // whose tops clear a metre OVER THE DOG'S OWN PAWS: nothing else on a dog is that shape in that place.
 //
 // This read `k.z+k.h/2>1` - the box's top in WORLD z - and that was a measurement of the dog only
 // for as long as this file drove the painter with a flat plane. On the real terrain city/streets.js
 // hands it, the military window stands 9.5 m to 45 m up, every ear box in it tops out at 15.79 m or
 // more, and `>1` is then satisfied by the HILL: a dog with its ears laid flat, or with no ears at
 // all, sails through. Sampling the ground under the EAR does not fix it either - the ear hangs out
 // to the side of the feet the painter sampled, so on a slope it reads a centimetre or two short of
 // the metre, and the two perfectly correct dogs on Rail line -27,-36 came out at 0.98 m and failed.
 //
 // So it is measured against the dog's OWN lowest paw within 1.5 m, which is terrain-free by
 // construction. Measured over the whole window: smallest clearance 1.131 m on the flat plane and
 // 1.131 m on the real terrain - the same number, which is what a measurement of an animal rather
 // than of a mountain looks like.
 const earUp=k=>{
  let paw=Infinity
  for(const o of out)if(Math.hypot(k.x-o.x,k.y-o.y)<=1.5)paw=Math.min(paw,o.z-o.h/2)
  return k.z+k.h/2-paw>1
 }
 const up=out.filter(k=>k.w<=.12&&k.l<=.12&&earUp(k))
 assert(up.length>=4,'the two dogs at '+b.id+' have '+up.length+' erect ears between them, not 4')
}
assert(axis.X>=6&&axis.Y>=6,'the window gave '+axis.X+' patrols on a fence running across the chunk '
 +'and '+axis.Y+' on one running up it - an axis untested is an axis that is not being read')

// THEY WALK IT, BOTH WAYS, AND NEVER LEAVE IT. Over a full lap: forward and back along the fence,
// every box still beside the wire at every moment, and the distance from the wire never changing -
// a patrol that drifts off the line at the turn is a dog that has given up.
let bothWays=0
const laps=dogs.slice(0,8)
for(const {b,n,f} of laps){
 const alongY=f[0].l>f[0].w
 let fwd=0,back=0,prev=null,cMin=Infinity,cMax=-Infinity
 for(let q=0;q<150;q++){
  const t=q*.6, o=paint(b,n,t).out
  for(const k of o){
   const d=nearest(k,f)
   assert(d<=BESIDE,'at t='+t.toFixed(1)+'s a dog at '+b.id+' is '+d.toFixed(1)+' m off the fence - '
    +'it has walked past the end of the run')
  }
  const [mx,my]=centre(o), a=alongY?my:mx, c=alongY?mx:my
  cMin=Math.min(cMin,c);cMax=Math.max(cMax,c)
  if(prev!=null){if(a-prev>.05)fwd++;else if(prev-a>.05)back++}
  prev=a
 }
 assert(cMax-cMin<.4,'the patrol at '+b.id+' wanders '+(cMax-cMin).toFixed(2)+' m towards and away '
  +'from the fence; it is meant to hold its line')
 if(fwd>5&&back>5)bothWays++
}
assert.equal(bothWays,laps.length,'only '+bothWays+' of '+laps.length+' patrols were seen walking '
 +'the fence in BOTH directions over a lap - back and forth is the whole beat')

// ---------------------------------------------------------------------------------------------
// THE HARE
const hares=sweep(HARE_W,'jackrabbit')
assert(hares.length>=20,'only '+hares.length+' jackrabbit chunks in the desert-and-candy window')
let eared=0
const family={desert:0,candy:0}
for(const {b,out} of hares){
 assert(!MILS.includes(b.zone),'a jackrabbit on a military zone')
 assert(DESERTS.includes(b.zone)||CANDIES.includes(b.zone),'a jackrabbit in '+b.zone
  +', which is neither the desert nor candy country')
 if(DESERTS.includes(b.zone))family.desert++;else family.candy++
 // ONE animal: every box of it within a metre and a half of every other.
 const xs=out.map(k=>k.x), ys=out.map(k=>k.y)
 const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))
 assert(span<1.6,'the jackrabbit at '+b.id+' is spread over '+span.toFixed(1)+' m, which is a herd')
 // THE ENORMOUS EARS, which ARE the animal. 42 cm of ear on a 62 cm body, and nothing else on it is
 // anywhere near that proportion - take them off and this is a lump of sand.
 if(out.filter(k=>k.h>=.3&&k.w<=.12&&k.l<=.12).length>=2)eared++
}
assert(family.desert>=5&&family.candy>=5,'the hares came out '+family.desert+' in the desert and '
 +family.candy+' in candy country - fauna-outpost.js says BOTH, and a side that never appears is a '
 +'predicate that does not work rather than a decision about where the animal lives')
assert(eared>=hares.length*.6,'only '+eared+' of '+hares.length+' hares had their ears up at 7.3 s. '
 +'The rest should be mid-dash with them laid back over the shoulders, not earless')

// STILL, AND THEN GONE. Both halves of it, on the same animal, over one closed loop.
let still=0,fast=0
const bolts=hares.slice(0,8)
for(const {b,n} of bolts){
 let top=0,run=0,best=0,prev=null
 for(let q=0;q<200;q++){
  const p=centre(paint(b,n,q*.1).out)
  if(prev){
   const v=Math.hypot(p[0]-prev[0],p[1]-prev[1])/.1
   top=Math.max(top,v)
   if(v<.02)run+=.1;else{best=Math.max(best,run);run=0}
  }
  prev=p
 }
 if(Math.max(best,run)>=6)still++
 if(top>=12)fast++
}
assert.equal(still,bolts.length,'only '+still+' of '+bolts.length+' hares held PERFECTLY still for '
 +'six seconds together - the stillness is half the animal')
assert.equal(fast,bolts.length,'only '+fast+' of '+bolts.length+' hares ever reached 12 m/s - a '
 +'jackrabbit that cannot outrun a car is a rabbit')

console.log('patrol: '+dogs.length+' guard dog patrols ('+axis.X+' on a fence running across the chunk, '
 +axis.Y+' on one running up it) - every box within '+BESIDE+' m of a real fence section, every pair '
 +'with its ears up; '+laps.length+' walked back and forth over a full lap without leaving the wire')
console.log('        '+hares.length+' jackrabbits ('+family.desert+' desert, '+family.candy
 +' candy country), '+eared+' with their ears up and the rest mid-dash; '
 +bolts.length+' followed over a loop - all still for six seconds, all over 12 m/s in the bolt')
console.log('        and no chunk of either is one fauna-herds.js would have taken first')
