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

// 64 chunks of Bluewater Bay, a fifth of it open water, and nothing on it. Boats exist in this world as
// a thing you can drive and as a collectible parked at the marina - the water itself was a blue field.
const HULL=0x2e3b4a, ROOF=0xe8eef4, MAST=0xd8d2c4, MAIN=0xf6f8fb
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/\n *if\(b\.zone==='Bluewater Bay'\)\{/.test(src),'the bay lost its sailboats')
// The water test is the whole safety of this: the bay is a coastline, and the same chunk holds
// promenade, sand and sea.
assert(/g\.world\.surface\(a,v\)!=='water'\)continue/.test(src),'the boats no longer check they are afloat')

const w=new World(413)
const draw=(b,n,t)=>{
 const out=[]
 eventArt({box:(x,y,z,ww,l,h,c,rot)=>out.push({x,y,z,w:ww,l,h,c,rot}),person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t,seed:413,night:0,cards:new Set(),players:[{}],world:w},b,n,()=>0)
 return out
}
let bay=0,checked=0,afloat=0,moved=0
for(let j=0;j<=430;j++)for(let i=-30;i<=30;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b||b.zone!=='Bluewater Bay')continue
 bay++
 if(bay%3)continue
 checked++
 const n=mix(413,i,j)
 let any=false
 for(let q=0;q<14;q++){
  const f=draw(b,n,4+q*5.3)
  const hulls=f.filter(k=>k.c===HULL)
  if(!hulls.length)continue
  any=true
  assert(hulls.length<=2,hulls.length+' boats at once in '+b.id+', which is a regatta')
  // EVERY hull on water. The bay is a coastline and a yacht on the car park is worse than an empty bay.
  for(const k of hulls)
   assert.equal(w.surface(k.x,k.y),'water','a sailboat aground on '+w.surface(k.x,k.y)+' at '+b.id)
  // A boat is a hull, a coachroof, a mast and two sails - drop any one and it is a floating crate.
  assert.equal(f.filter(k=>k.c===ROOF).length,hulls.length,'a boat without a coachroof in '+b.id)
  assert.equal(f.filter(k=>k.c===MAST).length,hulls.length,'a boat without a mast in '+b.id)
  assert.equal(f.filter(k=>k.c===MAIN).length,hulls.length,'a boat without a mainsail in '+b.id)
  // The mast stands ABOVE the hull, and the sail above the coachroof - or she is a raft with a plank.
  const hull=hulls[0],mast=f.find(k=>k.c===MAST)
  assert(mast.z>hull.z,'the mast is below the waterline in '+b.id)
  assert(mast.h>1.5,'a mast '+mast.h+' m tall, which is a flagpole on a dinghy')
  // Turned to her heading: an un-rotated boat is a box floating sideways.
  for(const k of hulls)assert(typeof k.rot==='number','a hull drawn without a heading in '+b.id)
 }
 if(any)afloat++
 // SHE SAILS. Over a few seconds the hull has to move, and at a pace a boat could hold.
 for(let q=0;q<14;q++){
  const A=draw(b,n,4+q*5.3).filter(k=>k.c===HULL),Bt=draw(b,n,4+q*5.3+1).filter(k=>k.c===HULL)
  if(A.length!==Bt.length||!A.length)continue
  const d=Math.max(...A.map((k,z)=>Math.hypot(k.x-Bt[z].x,k.y-Bt[z].y)))
  assert(d>.2,'a sailboat in '+b.id+' is doing '+d.toFixed(2)+' m/s, which is a moored one')
  assert(d<6,'a sailboat in '+b.id+' is doing '+d.toFixed(1)+' m/s, which is a speedboat')
  moved++
  break
 }
}
assert(bay>50,'the scan found only '+bay+' bay chunks')
assert(afloat>checked*.7,'only '+afloat+' of '+checked+' bay chunks ever had a sail on the water')
assert(moved>10,'only '+moved+' chunks had a boat that measurably moved')
// Nowhere inland: a yacht beating across the Lollipop forest is a different game.
for(const z of ['Fields','Downtown','Dune sea','Snowy pines']){
 for(let i=-30;i<=30;i++)for(let j=0;j<=430;j++){
  w.stream(i*B,j*B,0); const c=w.at(i*B,j*B); if(!c||c.zone!==z)continue
  assert.equal(draw(c,mix(413,i,j),9).filter(k=>k.c===HULL).length,0,'a sailboat in '+z)
  i=99;break
 }
}
console.log('sailboat: '+afloat+' of '+checked+' bay chunks with sail up, all afloat, all under way - ok')
