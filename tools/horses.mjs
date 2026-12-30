// SWEEP WIDENED AGAIN (an eighth biome, the bamboo forest, landed on 30 Dec). Adding a biome
// re-indexes BIOMES and re-cycles the twelve regions ringing the start, so the whole near-origin
// map is dealt again - this check's zone moved clean out of the window it was looking in and it
// failed with 'not found at all' while the zone was perfectly healthy a few regions further out.
// The window is wider; every threshold below is exactly what it was.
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

// 105 chunks of Western town with 210 hitching rails in them and nothing ever tied to one. A rail with
// no horse at it is a fence with delusions. The point of this one is PLACEMENT: a horse anywhere in the
// chunk is a loose horse, and the rail is the whole reason the horse is there.
const COATS=[0x6b4a33,0x3b3028,0x8a6a44,0x4a3b30]
const MUZZLE=0x241c16
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/\n *if\(b\.zone==='Western town'\)\{/.test(src),'the town lost its horses')

const w=new World(413)
const draw=(b,n,t)=>{
 const out=[]
 eventArt({box:(x,y,z,ww,l,h,c)=>out.push({x,y,z,w:ww,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t,seed:413,night:0,cards:new Set(),players:[{}],world:w},b,n,()=>0)
 return out
}
let town=0,checked=0,tied=0,rails=0
for(let j=-60;j<=430;j++)for(let i=-35;i<=35;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b||b.zone!=='Western town')continue
 town++
 if(town%5)continue
 checked++
 const n=mix(413,i,j)
 const hitch=b.items.filter(o=>o.type==='hitch'&&!o.gone)
 rails+=hitch.length
 const f=draw(b,n,6.2)
 const bodies=f.filter(k=>COATS.includes(k.c)&&k.w===.52)
 assert(bodies.length<=hitch.length,bodies.length+' horses for '+hitch.length+' rails in '+b.id)
 for(const h of bodies){
  // AT a rail. This is the whole point: a horse standing in the middle of the street is a loose horse.
  const near=hitch.map(o=>Math.hypot(o.x-h.x,o.y-h.y)).sort((a,c)=>a-c)[0]
  assert(near<2.6,'a horse '+near.toFixed(1)+' m from the nearest rail in '+b.id+', which is loose')
  assert(near>.6,'a horse standing inside the rail in '+b.id)
  // On its feet, not floating or sunk.
  assert(h.z>.4&&h.z<1.6,'a horse at '+h.z.toFixed(2)+' m in '+b.id)
 }
 if(bodies.length)tied++
 // It has a head that DIPS and a tail that SWISHES - a horse that never moves either is a statue, and
 // a hitching rail full of statues is worse than an empty one.
 // Sampled across the whole cycle rather than at two moments. The first version took t=2 and t=6.6,
 // which for a .7 rad/s wave are 3.2 rad apart - half a turn - and sin(x+PI) is -sin(x), so the two
 // readings agree exactly whenever the wave sits near its midpoint. It failed on a perfectly good horse.
 const head=t=>draw(b,n,t).filter(k=>k.c===MUZZLE&&k.w===.2).map(k=>k.z)
 const runs=[0,1.6,3.2,4.8,6.4,8].map(head).filter(r=>r.length===bodies.length&&r.length)
 if(runs.length>3){
  const spread=Math.max(...runs.map(r=>r[0]))-Math.min(...runs.map(r=>r[0]))
  assert(spread>.2,'no horse in '+b.id+' ever lifts its head (spread '+spread.toFixed(2)+' m)')
 }
 const tail=t=>draw(b,n,t).filter(k=>k.c===MUZZLE&&k.w===.12).map(k=>k.h)
 assert(tail(2).length===bodies.length||!bodies.length,'a horse without a tail in '+b.id)
}
assert(town>80,'the scan found only '+town+' Western town chunks')
assert(rails>checked,'only '+rails+' rails over '+checked+' chunks')
assert(tied>checked*.7,'only '+tied+' of '+checked+' chunks had a horse tied up')
// Nowhere else: a horse at a canal mooring is a different game.
for(const z of ['Fields','Downtown','Snow village','Canal town']){
 for(let i=-35;i<=35;i++)for(let j=-60;j<=430;j++){
  w.stream(i*B,j*B,0); const c=w.at(i*B,j*B); if(!c||c.zone!==z)continue
  assert.equal(draw(c,mix(413,i,j),6.2).filter(k=>COATS.includes(k.c)&&k.w===.52).length,0,'horses in '+z)
  i=99;break
 }
}
console.log('horses: '+tied+' of '+checked+' town chunks with a horse at the rail, '+rails+' rails - all tied, heads dipping - ok')
