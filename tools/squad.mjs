// This sweep was widened when the world became city-first: the same window now holds more city and
// fewer of the places this check is about. Checked before widening - Training ground, Rail line and
// Army base all still occur in quantity (2455, 939 and 3724 chunks in a 600x300 sweep), so this is a
// wider instrument, not a lowered bar. Every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {generate} from '../city/world.js'
import {mix} from '../city/region.js'
import {eventArt,SOLDIER_W} from '../city/happenings.js'
import {TERRAIN} from '../city/terrain.js'

// 168 chunks of training ground - 840 sandbags, 504 targets - and nobody to use any of it. A range with
// no one on it is a field of posts.
//
// Counts the TORSO BOX (0x5d6b3c, SOLDIER_W wide, one per soldier). The first version used s.person and
// this check passed on it - but s.person is the street renderer's pedestrian helper, which detours
// figures onto pavements, and out on a range it drew nothing at all. The check could not tell, because
// it was counting the CALL rather than anything that reaches a screen.
//
// The width is IMPORTED rather than typed in. It was typed in as .34, and when the soldier was rebuilt
// at the player's scale (SOLDIER_W became .4) this check would have found no torsos at all and reported
// "only 0 chunks ever had a squad" - a true-sounding failure about the wrong thing. tools/scale.mjs is
// what holds the soldier to the player's height; this file only has to find him.
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/\n *if\(b\.zone==='Training ground'\)\{/.test(src),'the training ground lost its squad')

const draw=(b,n,t)=>{
 const out=[]
 eventArt({box:(x,y,z,w,l,h,c)=>{if(c===0x5d6b3c&&w===SOLDIER_W)out.push({x,y})},person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t,seed:413,night:0,cards:new Set(),players:[{}],world:{surface:()=>'dirt'}},b,n,()=>0)
 return out
}
let ground=0,checked=0,out=0
for(let j=-40;j<=420;j++)for(let i=-30;i<=30;i++){
 const b=generate(413,i,j)
 if(b.zone!=='Training ground')continue
 ground++
 if(ground%5)continue
 checked++
 const n=mix(413,i,j)
 // Over a full lap somebody is always out; at any one moment they may be mid-cycle, so this samples.
 let seen=null
 for(let q=0;q<10&&!seen;q++){const f=draw(b,n,3+q*2.7);if(f.length>=4)seen=f}
 if(!seen)continue
 out++
 assert(seen.length<=6,'a squad of '+seen.length+', which is a crowd')
 const road=b.x+24
 for(const p of seen){
  // Off the carriageway. Nothing drills on the tarmac, and a figure standing there gets run over.
  // (a road's half width comes off city/terrain.js, so a widening turns this red - see tools/mesa.mjs)
  assert(Math.abs(p.x-road)>TERRAIN.roadEdge,'a soldier '+Math.abs(p.x-road).toFixed(1)+' m from the middle of the road in '+b.id)
  assert(Math.abs(p.x-road)<24,'a soldier '+Math.abs(p.x-road).toFixed(0)+' m off the road, out in the scrub')
 }
 // IN FILE. A file is the shape - the flock is a huddle, the reindeer are a line, and a squad abreast
 // reads as a crowd standing about rather than as a squad doubling round the perimeter.
 const xs=seen.map(p=>p.x),ys=seen.map(p=>p.y)
 const along=Math.max(...ys)-Math.min(...ys),across=Math.max(...xs)-Math.min(...xs)
 assert(along>across*2,'the squad in '+b.id+' is abreast ('+along.toFixed(1)+' m along, '+across.toFixed(1)+' across)')
 // All on one side: a squad split by a road is two squads.
 assert.equal(new Set(seen.map(p=>Math.sign(p.x-road))).size,1,'the squad in '+b.id+' is split across the road')
 // THEY MOVE, and at a pace a person could hold. Measured over a QUARTER second and only when the same
 // number are drawn, because members join at the back and drop off the front: comparing min(y) across a
 // second and a half compares two different soldiers, and reported 16.9 m/s for a file doing 2.85. The
 // version before that only asked whether they moved at all, and was happy with a 6.9 m/s sprint -
 // which is also why nobody driving past would ever have seen one.
 {
  const t0=3+9*2.7,A=draw(b,n,t0),B=draw(b,n,t0+.25)
  if(A.length===B.length&&A.length>=4){
   const ay=A.map(p=>p.y).sort((u,v)=>u-v),by=B.map(p=>p.y).sort((u,v)=>u-v)
   const speed=(ay.map((v,k)=>by[k]-v).sort((u,v)=>u-v)[ay.length>>1])/.25
   assert(speed>1,'the squad is doing '+speed.toFixed(2)+' m/s, so it is standing about')
   assert(speed<5,'the squad is doing '+speed.toFixed(1)+' m/s, which is a sprint not doubling')
  }
 }
 // Their legs are driven by the phase, or they are six statues sliding along the ground.
 const legs=tt=>{const o=[]
   eventArt({box:(x,y,z,w,l,h,c)=>{if(c===0x3f4a2c)o.push(y)},person:()=>{},sky:{reduce:false,graphics:'high'}},
    {t:tt,seed:413,night:0,cards:new Set(),players:[{}],world:{surface:()=>'dirt'}},b,n,()=>0)
   return o}
  const L1=legs(3+9*2.7),L2=legs(3+9*2.7+.18)
  if(L1.length&&L1.length===L2.length)
   assert(L1.some((v,k)=>Math.abs(v-L2[k])>.01),'nobody in '+b.id+' is moving their legs')
}
assert(ground>150,'the scan found only '+ground+' training ground chunks')
assert(out>15,'only '+out+' chunks ever had a squad out of '+checked+' checked')
// And nowhere else: a squad doubling round the Lollipop forest is a different game.
for(const z of ['Army base','Fields','Downtown','Snowy pines']){
 for(let i=-30;i<=30;i++)for(let j=-40;j<=420;j++){
  const b=generate(413,i,j); if(b.zone!==z)continue
  assert.equal(draw(b,mix(413,i,j),7.2).length,0,'a squad drilling in '+z)
  i=99;break
 }
}
console.log('squad: '+out+' of '+checked+' training ground chunks had a file out - off the road, in file, advancing - ok')
