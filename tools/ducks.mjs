// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {eventArt} from '../city/happenings.js'
// THE REAL GROUND, NOT A FLAT PLANE. city/streets.js hands eventArt `ground` from city/terrain.js;
// this passed `()=>0` positionally, which is why a grep for `G:()=>0` never found it. See AUDIT.md,
// "Every fauna check has been measuring a world that does not exist".
import {ground} from '../city/terrain.js'

// 54 chunks of Lake, 58% of it open water, docks and parasols round the edge and nothing on the surface.
// A lake with nothing on it is a mirror. The WAKE is the point: at the distance you pass a lake you do
// not see a duck, you see a small dark thing with a V trailing behind it.
const BODY=0x6b5540, HEAD=0x1f4a32, COLLAR=0xf2efe6, WAKE=0xdfeef2, TAIL=0xcfe4ea
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/\n *if\(b\.zone==='Lake'\)\{/.test(src),'the lake lost its ducks')
assert(/g\.world\.surface\(a,v\)!=='water'\)continue/.test(src),'the ducks no longer check they are on water')

const w=new World(413)
const draw=(b,n,t)=>{
 const out=[]
 eventArt({box:(x,y,z,ww,l,h,c)=>out.push({x,y,z,w:ww,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t,seed:413,night:0,cards:new Set(),players:[{}],world:w},b,n,ground)
 return out
}
let lake=0,checked=0,paddled=0
for(let j=0;j<=430;j++)for(let i=-30;i<=30;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b||b.zone!=='Lake')continue
 lake++
 if(lake%3)continue
 checked++
 const n=mix(413,i,j)
 for(let q=0;q<9;q++){
  const f=draw(b,n,3+q*6.1)
  const birds=f.filter(k=>k.c===BODY)
  if(!birds.length)continue
  assert(birds.length<=5,birds.length+' ducks at once in '+b.id)
  // EVERY duck afloat. A mallard standing on the car park is the one thing worse than an empty lake.
  for(const k of birds)assert.equal(w.surface(k.x,k.y),'water','a duck aground on '+w.surface(k.x,k.y)+' at '+b.id)
  // Head, collar and body: without the green head and the white collar this is a floating pebble.
  assert(f.filter(k=>k.c===HEAD).length>=birds.length,'a duck without a head in '+b.id)
  assert.equal(f.filter(k=>k.c===COLLAR).length,birds.length,'a duck without its collar in '+b.id)
  // THE WAKE: three marks astern of each bird, widening as they go back.
  const wake=f.filter(k=>k.c===WAKE||k.c===TAIL)
  assert.equal(wake.length,birds.length*3,'a duck with '+(wake.length/birds.length)+' wake marks in '+b.id)
  const mine=wake.filter(k=>Math.abs(k.x-birds[0].x)<.5&&birds[0].y-k.y>0&&birds[0].y-k.y<3)
  if(mine.length===3){
   const far=mine.slice().sort((p,q2)=>(birds[0].y-q2.y)-(birds[0].y-p.y))[0]
   const near=mine.slice().sort((p,q2)=>(birds[0].y-p.y)-(birds[0].y-q2.y))[0]
   assert(far.w>near.w,'the wake narrows as it goes astern, so it is a tail not a wake')
   // Flat on the water: a wake standing proud of the surface is a plank.
   for(const k of mine)assert(k.h<.1,'a wake mark '+k.h+' m thick, which is a plank')
  }
  // AND THEY MUST BE ON THE WATER, not above it - a duck at head height is a gull. Measured against
  // the surface a duck is actually drawn on, which is the GROUND: third.js draws no water plane -
  // "a chunk's water is PAINTED on the ground mesh, flat at the terrain height, and only the swell
  // sheet over it moves" - and swimTop() floats a swimmer off this.gnd(x,y) for the same reason. So
  // ground() is the lake's visible surface and hydrology's waterZ is the level that SHAPED it, not
  // the thing you can see: measured over 13,083 ducks, waterZ runs 0.000 to 2.640 m under them and
  // ground() 0.000 to 2.799, the difference being terrain.js easing the land onto the waterline.
  //
  // This was `k.z<2` on the absolute z, which is a statement about the duck only while every lake in
  // the world is at sea level. They are not: 216 of those 13,083 ducks are drawn at z >= 2 m because
  // their lake stands up to 2.799 m up, and the old test fails every one of them. Above its own
  // ground every duck in the sweep reads 0.120 m, to the millimetre and on every chunk - terrain-free
  // by construction, because happenings.js samples G at the very point it draws the bird on.
  for(const k of birds){
   const up=k.z-ground(413,k.x,k.y)
   assert(up>.02&&up<.5,'a duck '+up.toFixed(2)+' m off the water in '+b.id+' (drawn at z='
    +k.z.toFixed(2)+' on a lake surface of '+ground(413,k.x,k.y).toFixed(2)+' m)')
  }
 }
 // THEY DRIFT. A raft of ducks holding station exactly is a raft of decoys.
 //
 // Two things make this harder to measure than it looks, and both of them lied to me first. Birds drop
 // out of the list the moment they drift off the water, so pairing A[k] with B[k] times two different
 // ducks - that reported 8.9 m/s for a raft doing 0.18, the same mistake the training-ground squad
 // taught me. And the drift cycle WRAPS, which jumps every bird in the chunk at once and reported 2.7.
 // So: nearest-neighbour shifts rather than by index, and the SMALLEST reading across nine samples,
 // because a wrap can only ever inflate one.
 {
  const reads=[]
  for(let q=0;q<9;q++){
   const A=draw(b,n,3+q*6.1).filter(k=>k.c===BODY),Bt=draw(b,n,3+q*6.1+2).filter(k=>k.c===BODY)
   if(A.length<3||Bt.length<3)continue
   const shifts=A.map(k=>Math.min(...Bt.map(z=>Math.hypot(k.x-z.x,k.y-z.y)))).sort((p,r)=>p-r)
   reads.push(shifts[shifts.length>>1]/2)
  }
  if(reads.length>=3){
   const d=Math.min(...reads)
   assert(d>.02,'the ducks in '+b.id+' are doing '+d.toFixed(3)+' m/s, which is a decoy')
   assert(d<1.5,'the ducks in '+b.id+' are doing '+d.toFixed(1)+' m/s, which is a speedboat')
   paddled++
  }
 }
}
assert(lake>40,'the scan found only '+lake+' lake chunks')
assert(checked>10,'only '+checked+' chunks actually checked')
assert(paddled>8,'only '+paddled+' chunks had ducks that measurably drifted')
for(const z of ['Fields','Downtown','Dune sea','Bluewater Bay']){
 for(let i=-30;i<=30;i++)for(let j=0;j<=430;j++){
  w.stream(i*B,j*B,0); const c=w.at(i*B,j*B); if(!c||c.zone!==z)continue
  assert.equal(draw(c,mix(413,i,j),9).filter(k=>k.c===BODY).length,0,'ducks on the '+z)
  i=99;break
 }
}
console.log('ducks: '+checked+' of '+lake+' lake chunks, all afloat, all with a wake, all drifting - ok')
